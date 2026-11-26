package com.astraval.ecommercebackend.modules.coupon;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface CouponUsageRepository extends JpaRepository<CouponUsage, Long> {
    @Query("""
        select count(u) from CouponUsage u where u.coupon.couponId = :couponId
        and (u.status = com.astraval.ecommercebackend.modules.coupon.CouponUsageStatus.REDEEMED
          or (u.status = com.astraval.ecommercebackend.modules.coupon.CouponUsageStatus.RESERVED and u.expiresAt > :now))
        """)
    long countCommittedByCoupon(@Param("couponId") Long couponId, @Param("now") Instant now);

    @Query("""
        select count(u) from CouponUsage u where u.coupon.couponId = :couponId and u.userId = :userId
        and (u.status = com.astraval.ecommercebackend.modules.coupon.CouponUsageStatus.REDEEMED
          or (u.status = com.astraval.ecommercebackend.modules.coupon.CouponUsageStatus.RESERVED and u.expiresAt > :now))
        """)
    long countCommittedByCouponAndUser(@Param("couponId") Long couponId, @Param("userId") Long userId,
            @Param("now") Instant now);

    @Query("""
        select u from CouponUsage u where u.coupon.couponId = :couponId
        and (u.status = com.astraval.ecommercebackend.modules.coupon.CouponUsageStatus.REDEEMED
          or (u.status = com.astraval.ecommercebackend.modules.coupon.CouponUsageStatus.RESERVED and u.expiresAt > :now))
        """)
    List<CouponUsage> findCommittedByCoupon(@Param("couponId") Long couponId, @Param("now") Instant now);

    boolean existsByCouponCouponId(Long couponId);
    Optional<CouponUsage> findByCheckoutId(String checkoutId);
}
