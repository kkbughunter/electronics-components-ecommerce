package com.astraval.ecommercebackend.modules.checkout;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import jakarta.persistence.*;
import lombok.Data;
import com.astraval.ecommercebackend.modules.payment.PaymentGateway;

@Data
@Entity
@Table(name = "checkout_sessions", indexes = {
    @Index(name = "idx_checkout_user_status", columnList = "user_id,status"),
    @Index(name = "uk_checkout_gateway_order", columnList = "gateway,gateway_order_id", unique = true)
})
public class CheckoutSession {
    @Id @Column(length = 36) private String id;
    @Column(name = "user_id", nullable = false) private Long userId;
    @Column(name = "cart_id", nullable = false) private Long cartId;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20) private PaymentGateway gateway;
    @Column(name = "gateway_order_id", length = 80) private String gatewayOrderId;
    @Column(name = "gateway_payment_id", length = 80) private String gatewayPaymentId;
    @Column(name = "payment_session_id", columnDefinition = "TEXT") private String paymentSessionId;
    @Column(nullable = false, length = 30) private String status = "PENDING";
    @Column(nullable = false, precision = 12, scale = 2) private BigDecimal amount;
    @Column(name = "base_amount", precision = 12, scale = 2) private BigDecimal baseAmount;
    @Column(name = "payment_fee_percentage", precision = 5, scale = 2) private BigDecimal paymentFeePercentage;
    @Column(name = "payment_fee_amount", precision = 12, scale = 2) private BigDecimal paymentFeeAmount;
    @Column(name = "payment_fee_gst_percentage", precision = 5, scale = 2) private BigDecimal paymentFeeGstPercentage;
    @Column(name = "payment_fee_gst_amount", precision = 12, scale = 2) private BigDecimal paymentFeeGstAmount;
    @Column(name = "fee_breakdown_version", length = 30) private String feeBreakdownVersion;
    @Column(nullable = false, length = 3) private String currency;
    @Column(name = "gateway_fee", precision = 12, scale = 2) private BigDecimal gatewayFee = BigDecimal.ZERO;
    @Column(name = "gateway_fee_gst", precision = 12, scale = 2) private BigDecimal gatewayFeeGst = BigDecimal.ZERO;
    @Column(nullable = false, columnDefinition = "TEXT") private String snapshot;
    @Column(name = "order_id", unique = true) private Long orderId;
    @Column(name = "created_at", nullable = false) private LocalDateTime createdAt = LocalDateTime.now();
    @Column(name = "paid_at") private LocalDateTime paidAt;
    @Column(name = "review_reason", length = 1000) private String reviewReason;
}
