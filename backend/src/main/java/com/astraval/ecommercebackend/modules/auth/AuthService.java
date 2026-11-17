package com.astraval.ecommercebackend.modules.auth;

import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.common.exception.UnauthorizedException;
import com.astraval.ecommercebackend.common.util.JwtUtil;
import com.astraval.ecommercebackend.modules.auth.dto.AuthTokenResponse;
import com.astraval.ecommercebackend.modules.auth.dto.ForgotPasswordRequest;
import com.astraval.ecommercebackend.modules.auth.dto.LoginRequest;
import com.astraval.ecommercebackend.modules.auth.dto.RegisterRequest;
import com.astraval.ecommercebackend.modules.auth.dto.RegisterResponse;
import com.astraval.ecommercebackend.modules.auth.dto.ResendOtpRequest;
import com.astraval.ecommercebackend.modules.auth.dto.ResetPasswordRequest;
import com.astraval.ecommercebackend.modules.auth.dto.TokenRefreshRequest;
import com.astraval.ecommercebackend.modules.auth.dto.VerifyOtpRequest;
import com.astraval.ecommercebackend.modules.auth.otp.OtpPurpose;
import com.astraval.ecommercebackend.modules.auth.otp.UserOtp;
import com.astraval.ecommercebackend.modules.auth.otp.UserOtpRepository;
import com.astraval.ecommercebackend.modules.auth.token.RevokedRefreshToken;
import com.astraval.ecommercebackend.modules.auth.token.RevokedRefreshTokenRepository;
import com.astraval.ecommercebackend.modules.customer.Customer;
import com.astraval.ecommercebackend.modules.customer.CustomerRepository;
import com.astraval.ecommercebackend.modules.emailtemplate.EmailTemplateService;
import com.astraval.ecommercebackend.modules.user.User;
import com.astraval.ecommercebackend.modules.user.UserRepository;
import com.astraval.ecommercebackend.modules.user.role.RoleService;

import io.jsonwebtoken.Claims;

@Service
public class AuthService {

    private static final SecureRandom OTP_RANDOM = new SecureRandom();
    private static final String OTP_VERIFICATION_TEMPLATE = "OTP Verification";
    private static final String OTP_PASSWORD_RESET_TEMPLATE = "Password Reset OTP";

    private final UserRepository userRepository;
    private final UserOtpRepository userOtpRepository;
    private final RevokedRefreshTokenRepository revokedRefreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final EmailTemplateService emailTemplateService;
    private final RoleService roleService;
    private final CustomerRepository customerRepository;

    @Value("${auth.otp.expiration-minutes:10}")
    private int otpExpirationMinutes;

    public AuthService(
            UserRepository userRepository,
            UserOtpRepository userOtpRepository,
            RevokedRefreshTokenRepository revokedRefreshTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtUtil jwtUtil,
            EmailTemplateService emailTemplateService,
            RoleService roleService,
            CustomerRepository customerRepository) {
        this.userRepository = userRepository;
        this.userOtpRepository = userOtpRepository;
        this.revokedRefreshTokenRepository = revokedRefreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.emailTemplateService = emailTemplateService;
        this.roleService = roleService;
        this.customerRepository = customerRepository;
    }

    @Transactional
    public RegisterResponse register(RegisterRequest request) {
        String email = normalizeEmail(request.email());
        User user = userRepository.findByEmailIgnoreCase(email)
                .map(existingUser -> {
                    if (existingUser.isVerified()) {
                        throw new BadRequestException("User is already registered and verified");
                    }
                    return existingUser;
                })
                .orElseGet(User::new);

        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setVerified(false);
        user.setIsActive(true);
        user = userRepository.save(user);
        final User savedUser = user;
        roleService.assignDefaultUserRole(user);

        Customer customer = customerRepository.findByUserUserId(savedUser.getUserId())
                .orElseGet(() -> {
                    Customer newCustomer = new Customer();
                    newCustomer.setUser(savedUser);
                    return newCustomer;
                });
        customer.setFirstName(request.firstName().trim());
        customer.setLastName(trimToNull(request.lastName()));
        customer.setIsActive(true);
        customerRepository.save(customer);

        OtpDispatchResult otpDispatch = issueOtpForUser(
                user,
                OtpPurpose.REGISTRATION_VERIFICATION,
                OTP_VERIFICATION_TEMPLATE);

        return new RegisterResponse(user.getUserId(), user.getEmail(), otpDispatch.expiresAt(), otpDispatch.emailSent());
    }

    @Transactional
    public void verifyOtp(VerifyOtpRequest request) {
        User user = getActiveUserByEmail(normalizeEmail(request.email()), "Invalid email");

        UserOtp userOtp = validateOtp(user, request.otp(), OtpPurpose.REGISTRATION_VERIFICATION);
        userOtp.setUsed(true);
        userOtpRepository.save(userOtp);

        user.setVerified(true);
        userRepository.save(user);
    }

    @Transactional
    public AuthTokenResponse login(LoginRequest request) {
        User user = getActiveUserByEmail(normalizeEmail(request.email()), "Invalid email or password");

        if (!passwordEncoder.matches(request.password(), user.getPassword())) {
            throw new UnauthorizedException("Invalid email or password");
        }

        if (!user.isVerified()) {
            throw new UnauthorizedException("Account is not verified. Verify OTP first.");
        }

        user.setLastLoginAt(LocalDateTime.now());
        userRepository.save(user);

        return buildAuthTokens(user, request.rememberMe());
    }

    @Transactional
    public RegisterResponse resendOtp(ResendOtpRequest request) {
        String email = normalizeEmail(request.email());
        User user = userRepository.findByEmailIgnoreCaseAndIsActiveTrue(email)
                .orElseThrow(() -> new BadRequestException("User not found"));

        if (user.isVerified()) {
            throw new BadRequestException("User is already verified");
        }

        OtpDispatchResult otpDispatch = issueOtpForUser(
                user,
                OtpPurpose.REGISTRATION_VERIFICATION,
                OTP_VERIFICATION_TEMPLATE);

        return new RegisterResponse(user.getUserId(), user.getEmail(), otpDispatch.expiresAt(), otpDispatch.emailSent());
    }

    @Transactional(readOnly = true)
    public AuthTokenResponse refreshToken(TokenRefreshRequest request) {
        String refreshToken = request.refreshToken().trim();
        if (!jwtUtil.isTokenValid(refreshToken)) {
            throw new UnauthorizedException("Invalid refresh token");
        }

        Claims claims = jwtUtil.parseClaims(refreshToken);
        String tokenType = claims.get("type", String.class);
        if (!"refresh".equals(tokenType)) {
            throw new UnauthorizedException("Invalid refresh token type");
        }
        String tokenId = claims.getId();
        if (tokenId == null || tokenId.isBlank()) {
            throw new UnauthorizedException("Invalid refresh token");
        }
        if (revokedRefreshTokenRepository.existsByTokenId(tokenId)) {
            throw new UnauthorizedException("Refresh token is revoked");
        }

        Long userId;
        try {
            userId = Long.parseLong(claims.getSubject());
        } catch (NumberFormatException ex) {
            throw new UnauthorizedException("Invalid refresh token subject");
        }

        User user = userRepository.findByUserIdAndIsActiveTrue(userId)
                .orElseThrow(() -> new UnauthorizedException("User not found"));

        if (!user.isVerified()) {
            throw new UnauthorizedException("Account is not verified");
        }

        return buildAuthTokens(user, Boolean.TRUE.equals(claims.get("rememberMe", Boolean.class)));
    }

    @Transactional
    public void logout(TokenRefreshRequest request) {
        String refreshToken = request.refreshToken().trim();
        if (!jwtUtil.isTokenValid(refreshToken)) {
            return;
        }

        Claims claims = jwtUtil.parseClaims(refreshToken);
        String tokenType = claims.get("type", String.class);
        if (!"refresh".equals(tokenType)) {
            return;
        }

        String tokenId = claims.getId();
        if (tokenId == null || tokenId.isBlank() || revokedRefreshTokenRepository.existsByTokenId(tokenId)) {
            return;
        }

        Long userId;
        try {
            userId = Long.parseLong(claims.getSubject());
        } catch (NumberFormatException ex) {
            return;
        }

        LocalDateTime expiresAt = Instant.ofEpochMilli(claims.getExpiration().getTime())
                .atZone(ZoneId.systemDefault())
                .toLocalDateTime();

        RevokedRefreshToken revokedToken = new RevokedRefreshToken();
        revokedToken.setTokenId(tokenId);
        revokedToken.setUserId(userId);
        revokedToken.setExpiresAt(expiresAt);
        revokedRefreshTokenRepository.save(revokedToken);
    }

    @Transactional
    public void forgotPassword(ForgotPasswordRequest request) {
        String email = normalizeEmail(request.email());
        Optional<User> userOptional = userRepository.findByEmailIgnoreCaseAndIsActiveTrue(email);

        if (userOptional.isEmpty() || !userOptional.get().isVerified()) {
            return;
        }

        issueOtpForUser(
                userOptional.get(),
                OtpPurpose.PASSWORD_RESET,
                OTP_PASSWORD_RESET_TEMPLATE);
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        User user = getActiveUserByEmail(normalizeEmail(request.email()), "Invalid email");
        if (!user.isVerified()) {
            throw new UnauthorizedException("Account is not verified");
        }

        UserOtp userOtp = validateOtp(user, request.otp(), OtpPurpose.PASSWORD_RESET);
        userOtp.setUsed(true);
        userOtpRepository.save(userOtp);

        user.setPassword(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
    }

    private OtpDispatchResult issueOtpForUser(User user, OtpPurpose purpose, String templateName) {
        userOtpRepository.markAllUnusedAsUsed(user.getUserId(), purpose);

        LocalDateTime expiresAt = LocalDateTime.now().plusMinutes(otpExpirationMinutes);
        String otpCode = generateOtpCode();

        UserOtp userOtp = new UserOtp();
        userOtp.setUser(user);
        userOtp.setOtpCode(otpCode);
        userOtp.setPurpose(purpose);
        userOtp.setExpiresAt(expiresAt);
        userOtp.setUsed(false);
        userOtpRepository.save(userOtp);

        boolean otpEmailSent = emailTemplateService.sendTemplatedEmail(
                templateName,
                user.getEmail(),
                Map.of(
                        "otp", otpCode,
                        "otp_expiry_minutes", String.valueOf(otpExpirationMinutes)));
        return new OtpDispatchResult(expiresAt, otpEmailSent);
    }

    private UserOtp validateOtp(User user, String otp, OtpPurpose purpose) {
        UserOtp userOtp = userOtpRepository
                .findTopByUserUserIdAndOtpCodeAndPurposeAndUsedFalseOrderByCreatedDtDesc(user.getUserId(), otp, purpose)
                .orElseThrow(() -> new UnauthorizedException("Invalid OTP"));

        if (userOtp.getExpiresAt().isBefore(LocalDateTime.now())) {
            userOtp.setUsed(true);
            userOtpRepository.save(userOtp);
            throw new UnauthorizedException("OTP has expired");
        }
        return userOtp;
    }

    AuthTokenResponse buildAuthTokens(User user) {
        return buildAuthTokens(user, false);
    }

    AuthTokenResponse buildAuthTokens(User user, boolean rememberMe) {
        var roleCodes = roleService.getActiveRoleCodesForUser(user.getUserId());
        if (roleCodes.isEmpty()) {
            throw new UnauthorizedException("No roles assigned to this account. Contact support.");
        }

        String accessToken = jwtUtil.generateToken(user.getUserId(), user.getEmail(), roleCodes);
        String refreshToken = jwtUtil.generateRefreshToken(user.getUserId(), rememberMe);
        long refreshLifetime = rememberMe ? jwtUtil.getRememberRefreshExpirationSeconds() : jwtUtil.getRefreshExpirationSeconds();
        return new AuthTokenResponse(
                accessToken,
                refreshToken,
                "Bearer",
                jwtUtil.getJwtExpirationSeconds(),
                refreshLifetime,
                roleCodes);
    }

    private User getActiveUserByEmail(String email, String errorMessage) {
        return userRepository.findByEmailIgnoreCaseAndIsActiveTrue(email)
                .orElseThrow(() -> new UnauthorizedException(errorMessage));
    }

    private String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private String generateOtpCode() {
        return String.format("%06d", OTP_RANDOM.nextInt(1_000_000));
    }

    private record OtpDispatchResult(LocalDateTime expiresAt, boolean emailSent) {
    }
}
