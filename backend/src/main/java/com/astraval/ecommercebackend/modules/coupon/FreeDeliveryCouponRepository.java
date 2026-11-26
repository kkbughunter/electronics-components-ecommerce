package com.astraval.ecommercebackend.modules.coupon;

import java.util.Optional;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

public interface FreeDeliveryCouponRepository extends JpaRepository<FreeDeliveryCoupon, Long> {
    Optional<FreeDeliveryCoupon> findByCodeIgnoreCase(String code);
    boolean existsByCodeIgnoreCase(String code);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from FreeDeliveryCoupon c where c.couponId = :id")
    Optional<FreeDeliveryCoupon> lockById(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from FreeDeliveryCoupon c where upper(c.code) = upper(:code)")
    Optional<FreeDeliveryCoupon> lockByCode(@Param("code") String code);
}
