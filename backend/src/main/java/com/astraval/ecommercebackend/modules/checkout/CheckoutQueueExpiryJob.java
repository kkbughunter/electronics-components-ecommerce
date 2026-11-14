package com.astraval.ecommercebackend.modules.checkout;

import java.time.LocalDateTime;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class CheckoutQueueExpiryJob {
    private final CheckoutQueueRepository queue;
    public CheckoutQueueExpiryJob(CheckoutQueueRepository queue) { this.queue = queue; }

    @Scheduled(fixedDelay = 300000)
    @Transactional
    public void expireReservations() {
        queue.expire(CheckoutQueueStatus.RESERVED, CheckoutQueueStatus.EXPIRED, LocalDateTime.now());
    }
}
