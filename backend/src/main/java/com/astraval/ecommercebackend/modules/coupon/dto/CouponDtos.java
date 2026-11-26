package com.astraval.ecommercebackend.modules.coupon.dto;

import java.math.BigDecimal;
import java.time.Instant;

public final class CouponDtos {
    private CouponDtos() {}

    public record UpsertRequest(String code, String description, Boolean enabled, Instant activeFrom,
            Instant activeUntil, BigDecimal minimumSubtotal, Integer globalUsageLimit,
            Integer perCustomerUsageLimit) {}

    public record CouponResponse(Long couponId, String code, String description, boolean enabled,
            Instant activeFrom, Instant activeUntil, BigDecimal minimumSubtotal, Integer globalUsageLimit,
            Integer perCustomerUsageLimit, long redeemedOrReservedCount, long currentlyReservedCount,
            Instant createdAt, Instant updatedAt) {}
}
