package com.astraval.ecommercebackend.modules.coupon;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.beans.factory.annotation.Autowired;

import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.common.exception.ResourceNotFoundException;
import com.astraval.ecommercebackend.modules.coupon.dto.CouponDtos.*;

@Service
public class CouponService {
    private final FreeDeliveryCouponRepository coupons;
    private final CouponUsageRepository usages;
    private final Clock clock;

    @Autowired
    public CouponService(FreeDeliveryCouponRepository coupons, CouponUsageRepository usages) {
        this(coupons, usages, Clock.systemUTC());
    }

    CouponService(FreeDeliveryCouponRepository coupons, CouponUsageRepository usages, Clock clock) {
        this.coupons = coupons; this.usages = usages; this.clock = clock;
    }

    public record CouponApplication(Long couponId, String code, BigDecimal originalDeliveryFee,
            BigDecimal discountAmount, Instant activeFrom, Instant activeUntil, BigDecimal minimumSubtotal,
            Integer globalUsageLimit, Integer perCustomerUsageLimit) {
        public CouponApplication(Long couponId, String code, BigDecimal originalDeliveryFee, BigDecimal discountAmount) {
            this(couponId, code, originalDeliveryFee, discountAmount, null, null, null, null, null);
        }
    }

    @Transactional
    public FreeDeliveryCoupon create(UpsertRequest input, Long actorId) {
        String code = normalize(input == null ? null : input.code());
        if (coupons.existsByCodeIgnoreCase(code)) throw new BadRequestException("Coupon code already exists");
        var coupon = new FreeDeliveryCoupon();
        coupon.setCode(code); coupon.setCreatedBy(requireActor(actorId)); coupon.setCreatedAt(clock.instant());
        apply(coupon, input, actorId);
        return coupons.save(coupon);
    }

    @Transactional
    public FreeDeliveryCoupon update(Long id, UpsertRequest input, Long actorId) {
        var coupon = coupons.findById(id).orElseThrow(() -> new ResourceNotFoundException("Coupon not found"));
        if (!coupon.getCode().equals(normalize(input == null ? null : input.code())))
            throw new BadRequestException("Coupon code cannot be changed");
        Instant now = clock.instant();
        long committed = usages.countCommittedByCoupon(id, now);
        if (input.globalUsageLimit() != null && input.globalUsageLimit() < committed)
            throw new BadRequestException("Global limit cannot be below active or redeemed usage");
        if (input.perCustomerUsageLimit() != null) {
            long maximum = usages.findCommittedByCoupon(id, now).stream()
                    .collect(Collectors.groupingBy(CouponUsage::getUserId, Collectors.counting()))
                    .values().stream().mapToLong(Long::longValue).max().orElse(0L);
            if (input.perCustomerUsageLimit() < maximum)
                throw new BadRequestException("Per-customer limit cannot be below active or redeemed usage");
        }
        apply(coupon, input, actorId);
        return coupons.save(coupon);
    }

    @Transactional(readOnly = true)
    public CouponApplication validateForQuote(String rawCode, Long userId, BigDecimal merchandiseSubtotal,
            BigDecimal deliveryFee, Instant requestedAt) {
        Instant now = requestedAt == null ? clock.instant() : requestedAt;
        var coupon = coupons.findByCodeIgnoreCase(normalize(rawCode))
                .orElseThrow(() -> new BadRequestException("Coupon code is invalid"));
        validateEligibility(coupon, userId, money(merchandiseSubtotal), money(deliveryFee), now);
        BigDecimal delivery = money(deliveryFee);
        return application(coupon, delivery);
    }

    @Transactional
    public CouponApplication reserve(String rawCode, Long userId, BigDecimal merchandiseSubtotal,
            BigDecimal deliveryFee, String checkoutId, Instant expiresAt, Instant requestedAt) {
        if (checkoutId == null || checkoutId.isBlank() || expiresAt == null)
            throw new BadRequestException("Checkout reservation details are required");
        Instant now = requestedAt == null ? clock.instant() : requestedAt;
        var existing = usages.findByCheckoutId(checkoutId);
        if (existing.isPresent()) {
            var usage = existing.get();
            if (usage.getStatus() == CouponUsageStatus.RESERVED && usage.getExpiresAt().isAfter(now)) {
                BigDecimal delivery = money(deliveryFee);
                return application(usage.getCoupon(), delivery);
            }
            throw new BadRequestException("Coupon reservation is no longer active");
        }
        if (!expiresAt.isAfter(now)) throw new BadRequestException("Coupon reservation expiry is invalid");
        var coupon = coupons.lockByCode(normalize(rawCode))
                .orElseThrow(() -> new BadRequestException("Coupon code is invalid"));
        validateEligibility(coupon, userId, money(merchandiseSubtotal), money(deliveryFee), now);
        var usage = new CouponUsage();
        usage.setCoupon(coupon); usage.setUserId(userId); usage.setCheckoutId(checkoutId);
        usage.setStatus(CouponUsageStatus.RESERVED); usage.setReservedAt(now); usage.setExpiresAt(expiresAt);
        usages.saveAndFlush(usage);
        BigDecimal delivery = money(deliveryFee);
        return application(coupon, delivery);
    }

    @Transactional
    public void release(String checkoutId, Instant releasedAt) {
        usages.lockByCheckoutId(checkoutId).ifPresent(usage -> {
            if (usage.getStatus() == CouponUsageStatus.RESERVED) {
                usage.setStatus(CouponUsageStatus.RELEASED);
                usage.setReleasedAt(releasedAt == null ? clock.instant() : releasedAt);
            }
        });
    }

    @Transactional
    public CouponUsage redeem(String checkoutId, Long orderId, Instant redeemedAt) {
        var usage = usages.lockByCheckoutId(checkoutId)
                .orElseThrow(() -> new ResourceNotFoundException("Coupon reservation not found"));
        if (usage.getStatus() == CouponUsageStatus.REDEEMED) {
            if (!Objects.equals(usage.getOrderId(), orderId))
                throw new BadRequestException("Coupon reservation belongs to another order");
            return usage;
        }
        usage.setLateRedemption(usage.getStatus() == CouponUsageStatus.RELEASED);
        usage.setStatus(CouponUsageStatus.REDEEMED); usage.setOrderId(orderId);
        usage.setRedeemedAt(redeemedAt == null ? clock.instant() : redeemedAt);
        return usages.save(usage);
    }

    @Transactional
    public int releaseExpired(Instant now) {
        return usages.releaseExpired(now == null ? clock.instant() : now);
    }

    @Transactional(readOnly = true)
    public List<CouponResponse> list() {
        Instant now = clock.instant();
        return coupons.findAll(org.springframework.data.domain.Sort.by("code")).stream()
                .map(coupon -> response(coupon, now)).toList();
    }

    @Transactional(readOnly = true)
    public CouponResponse response(FreeDeliveryCoupon coupon) {
        return response(coupon, clock.instant());
    }

    @Transactional
    public void delete(Long id) {
        var coupon = coupons.findById(id).orElseThrow(() -> new ResourceNotFoundException("Coupon not found"));
        if (usages.existsByCouponCouponId(id)) throw new BadRequestException("Used coupons cannot be deleted; disable this coupon instead");
        coupons.delete(coupon);
    }

    private void validateEligibility(FreeDeliveryCoupon coupon, Long userId, BigDecimal subtotal,
            BigDecimal deliveryFee, Instant now) {
        if (!coupon.isEnabled()) throw new BadRequestException("Coupon is disabled");
        if (now.isBefore(coupon.getActiveFrom())) throw new BadRequestException("Coupon is not active yet");
        if (!now.isBefore(coupon.getActiveUntil())) throw new BadRequestException("Coupon has expired");
        if (subtotal.compareTo(coupon.getMinimumSubtotal()) < 0)
            throw new BadRequestException("Order subtotal does not meet this coupon's minimum");
        if (deliveryFee.signum() <= 0) throw new BadRequestException("Delivery is already free");
        long global = usages.countCommittedByCoupon(coupon.getCouponId(), now);
        if (coupon.getGlobalUsageLimit() != null && global >= coupon.getGlobalUsageLimit())
            throw new BadRequestException("Coupon usage limit has been reached");
        long customer = usages.countCommittedByCouponAndUser(coupon.getCouponId(), userId, now);
        if (coupon.getPerCustomerUsageLimit() != null && customer >= coupon.getPerCustomerUsageLimit())
            throw new BadRequestException("You have already used this coupon");
    }

    private void apply(FreeDeliveryCoupon coupon, UpsertRequest input, Long actorId) {
        if (input == null || input.activeFrom() == null || input.activeUntil() == null
                || !input.activeUntil().isAfter(input.activeFrom()))
            throw new BadRequestException("Coupon end time must be after its start time");
        BigDecimal minimum = money(input.minimumSubtotal());
        if (minimum.signum() < 0) throw new BadRequestException("Minimum subtotal cannot be negative");
        validateLimit(input.globalUsageLimit(), "Global usage limit");
        validateLimit(input.perCustomerUsageLimit(), "Per-customer usage limit");
        coupon.setDescription(trimToNull(input.description())); coupon.setEnabled(!Boolean.FALSE.equals(input.enabled()));
        coupon.setActiveFrom(input.activeFrom()); coupon.setActiveUntil(input.activeUntil());
        coupon.setMinimumSubtotal(minimum); coupon.setGlobalUsageLimit(input.globalUsageLimit());
        coupon.setPerCustomerUsageLimit(input.perCustomerUsageLimit()); coupon.setModifiedBy(requireActor(actorId));
        coupon.setUpdatedAt(clock.instant());
    }

    private CouponResponse response(FreeDeliveryCoupon coupon, Instant now) {
        long committed = usages.countCommittedByCoupon(coupon.getCouponId(), now);
        long reserved = usages.findCommittedByCoupon(coupon.getCouponId(), now).stream()
                .filter(usage -> usage.getStatus() == CouponUsageStatus.RESERVED && usage.getExpiresAt().isAfter(now)).count();
        return new CouponResponse(coupon.getCouponId(), coupon.getCode(), coupon.getDescription(), coupon.isEnabled(),
                coupon.getActiveFrom(), coupon.getActiveUntil(), coupon.getMinimumSubtotal(), coupon.getGlobalUsageLimit(),
                coupon.getPerCustomerUsageLimit(), committed, reserved, coupon.getCreatedAt(), coupon.getUpdatedAt());
    }

    private static CouponApplication application(FreeDeliveryCoupon coupon, BigDecimal delivery) {
        return new CouponApplication(coupon.getCouponId(), coupon.getCode(), delivery, delivery,
                coupon.getActiveFrom(), coupon.getActiveUntil(), coupon.getMinimumSubtotal(),
                coupon.getGlobalUsageLimit(), coupon.getPerCustomerUsageLimit());
    }

    private static String normalize(String code) {
        String normalized = code == null ? "" : code.trim().toUpperCase(Locale.ROOT);
        if (!normalized.matches("[A-Z0-9-]{4,32}"))
            throw new BadRequestException("Coupon code must be 4-32 letters, numbers, or hyphens");
        return normalized;
    }
    private static BigDecimal money(BigDecimal value) {
        return (value == null ? BigDecimal.ZERO : value).setScale(2, RoundingMode.HALF_UP);
    }
    private static void validateLimit(Integer value, String label) {
        if (value != null && value < 1) throw new BadRequestException(label + " must be positive");
    }
    private static Long requireActor(Long actor) {
        if (actor == null || actor < 1) throw new BadRequestException("Administrator identity is required");
        return actor;
    }
    private static String trimToNull(String value) {
        if (value == null || value.isBlank()) return null;
        String trimmed = value.trim();
        if (trimmed.length() > 255) throw new BadRequestException("Coupon description is too long");
        return trimmed;
    }
}
