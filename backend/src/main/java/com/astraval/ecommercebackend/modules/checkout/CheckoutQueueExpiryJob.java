package com.astraval.ecommercebackend.modules.checkout;

import java.time.LocalDateTime;
import java.time.Instant;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class CheckoutQueueExpiryJob {
    private final CheckoutQueueRepository queue;
    private final com.astraval.ecommercebackend.modules.coupon.CouponService coupons;
    public CheckoutQueueExpiryJob(CheckoutQueueRepository queue,
            com.astraval.ecommercebackend.modules.coupon.CouponService coupons) {
        this.queue = queue; this.coupons = coupons;
    }

    @Scheduled(fixedDelay = 300000)
    @Transactional
    public void expireReservations() {
        Instant now = Instant.now();
        queue.expire(CheckoutQueueStatus.RESERVED, CheckoutQueueStatus.EXPIRED,
                LocalDateTime.ofInstant(now, java.time.ZoneId.systemDefault()));
        coupons.releaseExpired(now);
    }
}
