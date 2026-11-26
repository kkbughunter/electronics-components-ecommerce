package com.astraval.ecommercebackend.modules.coupon;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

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

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from CouponUsage u where u.checkoutId = :checkoutId")
    Optional<CouponUsage> lockByCheckoutId(@Param("checkoutId") String checkoutId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
        update CouponUsage u set u.status = com.astraval.ecommercebackend.modules.coupon.CouponUsageStatus.RELEASED,
        u.releasedAt = :now where u.status = com.astraval.ecommercebackend.modules.coupon.CouponUsageStatus.RESERVED
        and u.expiresAt <= :now
        and (not exists (select s.id from com.astraval.ecommercebackend.modules.checkout.CheckoutSession s where s.id = u.checkoutId)
          or exists (select s.id from com.astraval.ecommercebackend.modules.checkout.CheckoutSession s
            where s.id = u.checkoutId and s.status in ('PENDING','CLOSED')))
        """)
    int releaseExpired(@Param("now") Instant now);
}
