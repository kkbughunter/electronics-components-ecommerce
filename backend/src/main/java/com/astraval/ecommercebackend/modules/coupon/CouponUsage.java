package com.astraval.ecommercebackend.modules.coupon;

import java.time.Instant;
import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "coupon_usages", indexes = {
        @Index(name = "idx_coupon_usage_coupon_status", columnList = "coupon_id,status"),
        @Index(name = "idx_coupon_usage_customer_status", columnList = "coupon_id,user_id,status")
}, uniqueConstraints = {
        @UniqueConstraint(name = "uk_coupon_usage_checkout", columnNames = "checkout_id"),
        @UniqueConstraint(name = "uk_coupon_usage_order", columnNames = "order_id")
})
public class CouponUsage {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "usage_id") private Long usageId;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "coupon_id", nullable = false) private FreeDeliveryCoupon coupon;
    @Column(name = "user_id", nullable = false) private Long userId;
    @Column(name = "checkout_id", nullable = false, length = 36) private String checkoutId;
    @Column(name = "order_id") private Long orderId;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20)
    private CouponUsageStatus status = CouponUsageStatus.RESERVED;
    @Column(name = "expires_at", nullable = false) private Instant expiresAt;
    @Column(name = "reserved_at", nullable = false) private Instant reservedAt;
    @Column(name = "redeemed_at") private Instant redeemedAt;
    @Column(name = "released_at") private Instant releasedAt;
    @Column(name = "late_redemption", nullable = false) private boolean lateRedemption;
}
