package com.astraval.ecommercebackend.modules.checkout;

import java.time.LocalDateTime;
import java.time.Instant;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.PageRequest;
import lombok.extern.slf4j.Slf4j;

@Component
@Slf4j
public class CheckoutQueueExpiryJob {
    private final CheckoutQueueRepository queue;
    private final com.astraval.ecommercebackend.modules.coupon.CouponService coupons;
    private final CheckoutService checkouts;
    public CheckoutQueueExpiryJob(CheckoutQueueRepository queue,
            com.astraval.ecommercebackend.modules.coupon.CouponService coupons, CheckoutService checkouts) {
        this.queue = queue; this.coupons = coupons; this.checkouts = checkouts;
    }

    @Scheduled(fixedDelay = 300000)
    @Transactional
    public void expireReservations() {
        Instant now = Instant.now();
        queue.findExpired(CheckoutQueueStatus.RESERVED,
                LocalDateTime.ofInstant(now, java.time.ZoneId.systemDefault()), PageRequest.of(0, 1000)).stream()
                .map(CheckoutQueueEntry::getCheckoutId).distinct().forEach(id -> {
                    try { checkouts.reconcileForExpiry(id); }
                    catch (RuntimeException ex) { log.warn("Unable to reconcile expiring checkout {}", id, ex); }
                });
        queue.expire(CheckoutQueueStatus.RESERVED, CheckoutQueueStatus.EXPIRED,
                LocalDateTime.ofInstant(now, java.time.ZoneId.systemDefault()));
        coupons.releaseExpired(now);
    }
}
