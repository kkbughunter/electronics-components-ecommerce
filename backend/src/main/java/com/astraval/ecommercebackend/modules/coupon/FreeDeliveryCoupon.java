package com.astraval.ecommercebackend.modules.coupon;

import java.math.BigDecimal;
import java.time.Instant;
import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "free_delivery_coupons", uniqueConstraints =
        @UniqueConstraint(name = "uk_free_delivery_coupon_code", columnNames = "code"))
public class FreeDeliveryCoupon {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "coupon_id") private Long couponId;
    @Column(nullable = false, length = 32) private String code;
    @Column(length = 255) private String description;
    @Column(nullable = false) private boolean enabled = true;
    @Column(name = "active_from", nullable = false) private Instant activeFrom;
    @Column(name = "active_until", nullable = false) private Instant activeUntil;
    @Column(name = "minimum_subtotal", nullable = false, precision = 12, scale = 2)
    private BigDecimal minimumSubtotal = BigDecimal.ZERO.setScale(2);
    @Column(name = "global_usage_limit") private Integer globalUsageLimit;
    @Column(name = "per_customer_usage_limit") private Integer perCustomerUsageLimit;
    @Column(name = "created_by", nullable = false) private Long createdBy;
    @Column(name = "modified_by", nullable = false) private Long modifiedBy;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;
}
