package com.astraval.ecommercebackend.modules.payment;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Arrays;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.astraval.ecommercebackend.common.exception.BadRequestException;
import org.springframework.beans.factory.annotation.Autowired;

@Service
public class GatewaySettingsService {
    private final GatewaySettingRepository repository;
    private final RazorpayProperties razorpay;
    private final CashfreeProperties cashfree;
    private static final BigDecimal FEE_GST_PERCENTAGE = new BigDecimal("18.00");

    public GatewaySettingsService(GatewaySettingRepository repository, RazorpayProperties razorpay, CashfreeProperties cashfree) {
        this.repository = repository; this.razorpay = razorpay; this.cashfree = cashfree;
    }
    /** Compatibility constructor for callers compiled against the former company-wide fee policy. */
    @Autowired
    public GatewaySettingsService(GatewaySettingRepository repository, RazorpayProperties razorpay, CashfreeProperties cashfree,
            com.astraval.ecommercebackend.modules.backoffice.company.CompanyService ignoredCompanyFeePolicy) {
        this(repository, razorpay, cashfree);
    }

    public record GatewayStatus(PaymentGateway gateway, boolean enabled, boolean configured, boolean available,
            BigDecimal feePercentage, BigDecimal feeGstPercentage) {}
    public record GatewayOption(PaymentGateway gateway, BigDecimal feePercentage, BigDecimal feeGstPercentage) {}
    public record FeeBreakdown(BigDecimal providerRate, BigDecimal providerFee, BigDecimal feeGstRate,
            BigDecimal providerFeeGst, BigDecimal totalCharge) {}

    public List<GatewayStatus> list() {
        return Arrays.stream(PaymentGateway.values()).map(this::status).toList();
    }

    public List<PaymentGateway> available() {
        return list().stream().filter(GatewayStatus::available).map(GatewayStatus::gateway).toList();
    }

    public List<GatewayOption> availableOptions() {
        return list().stream().filter(GatewayStatus::available)
                .map(status -> new GatewayOption(status.gateway(), status.feePercentage(), status.feeGstPercentage())).toList();
    }

    public BigDecimal feePercentage(PaymentGateway gateway) {
        if (gateway == null) throw new BadRequestException("Payment gateway is required");
        return providerRate(gateway);
    }

    public BigDecimal feeGstPercentage() { return FEE_GST_PERCENTAGE; }

    private BigDecimal providerRate(PaymentGateway gateway) {
        if (gateway == null) throw new BadRequestException("Payment gateway is required");
        return gateway == PaymentGateway.CASHFREE ? new BigDecimal("1.95") : new BigDecimal("2.00");
    }

    public FeeBreakdown feeBreakdown(PaymentGateway gateway, BigDecimal baseAmount) {
        if (baseAmount == null || baseAmount.signum() < 0) throw new BadRequestException("Payment amount is invalid");
        BigDecimal rate = providerRate(gateway);
        BigDecimal fee = baseAmount.multiply(rate).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
        BigDecimal gst = fee.multiply(FEE_GST_PERCENTAGE).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
        return new FeeBreakdown(rate, fee, FEE_GST_PERCENTAGE, gst, fee.add(gst).setScale(2, RoundingMode.HALF_UP));
    }

    public BigDecimal customerFee(PaymentGateway gateway, BigDecimal baseAmount) {
        return feeBreakdown(gateway, baseAmount).totalCharge();
    }

    public void requireAvailable(PaymentGateway gateway) {
        if (gateway == null || !status(gateway).available()) {
            throw new BadRequestException("Selected payment gateway is unavailable. Please choose another gateway.");
        }
    }

    @Transactional
    public GatewayStatus update(PaymentGateway gateway, boolean enabled) {
        if (enabled && !configured(gateway)) {
            throw new BadRequestException("Credentials are not configured. Please contact the development team.");
        }
        GatewaySetting setting = repository.findById(gateway).orElseGet(GatewaySetting::new);
        setting.setGateway(gateway);
        setting.setEnabled(enabled);
        repository.save(setting);
        return new GatewayStatus(gateway, enabled, configured(gateway), enabled && configured(gateway),
                feePercentage(gateway), feeGstPercentage());
    }

    private GatewayStatus status(PaymentGateway gateway) {
        boolean enabled = repository.findById(gateway).map(GatewaySetting::isEnabled).orElse(gateway == PaymentGateway.RAZORPAY);
        boolean configured = configured(gateway);
        return new GatewayStatus(gateway, enabled, configured, enabled && configured,
                feePercentage(gateway), feeGstPercentage());
    }

    private boolean configured(PaymentGateway gateway) {
        return switch (gateway) {
            case RAZORPAY -> present(razorpay.getKeyId()) && present(razorpay.getKeySecret());
            case CASHFREE -> present(cashfree.getClientId()) && present(cashfree.getClientSecret())
                    && List.of("sandbox", "production").contains(cashfree.getMode());
        };
    }
    private boolean present(String value) { return value != null && !value.isBlank(); }
}
