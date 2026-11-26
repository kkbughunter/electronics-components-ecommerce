package com.astraval.ecommercebackend.modules.checkout;

import java.time.LocalDateTime;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.data.domain.PageRequest;
import lombok.extern.slf4j.Slf4j;

@Component
@Slf4j
public class CheckoutQueueExpiryJob {
    private final CheckoutQueueRepository queue;
    private final CheckoutService checkouts;
    public CheckoutQueueExpiryJob(CheckoutQueueRepository queue, CheckoutService checkouts) {
        this.queue = queue; this.checkouts = checkouts;
    }

    @Scheduled(fixedDelay = 300000)
    public void expireReservations() {
        LocalDateTime now = LocalDateTime.now();
        String cursor = null;
        while (true) {
            var ids = queue.findExpiredCheckoutIds(CheckoutQueueStatus.RESERVED, now, cursor, PageRequest.of(0, 1000));
            if (ids.isEmpty()) return;
            for (String id : ids) {
                try {
                    var result = checkouts.reconcileForExpiry(id);
                    if ("PENDING".equals(result.status()) || "CLOSED".equals(result.status())) checkouts.expireUnpaid(id);
                } catch (RuntimeException ex) {
                    log.warn("Unable to reconcile expiring checkout {}; reservation retained", id, ex);
                }
            }
            cursor = ids.getLast();
            if (ids.size() < 1000) return;
        }
    }
}
