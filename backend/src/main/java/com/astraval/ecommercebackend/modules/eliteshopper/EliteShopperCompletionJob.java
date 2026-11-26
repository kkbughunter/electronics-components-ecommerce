package com.astraval.ecommercebackend.modules.eliteshopper;

import java.time.Instant;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class EliteShopperCompletionJob {
    private final EliteShopperEventService events;
    private final EliteShopperReconciliationService reconciliation;
    public EliteShopperCompletionJob(EliteShopperEventService events, EliteShopperReconciliationService reconciliation) { this.events=events; this.reconciliation=reconciliation; }
    @Scheduled(fixedDelayString = "${elite-shopper.reconcile-delay-ms:60000}")
    public void reconcile() { reconciliation.reconcileLiveAndCompleted(); events.completeExpired(Instant.now()); }
}
