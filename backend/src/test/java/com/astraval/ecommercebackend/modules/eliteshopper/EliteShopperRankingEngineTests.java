package com.astraval.ecommercebackend.modules.eliteshopper;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

import com.astraval.ecommercebackend.modules.eliteshopper.EliteShopperRankingEngine.EventRules;
import com.astraval.ecommercebackend.modules.eliteshopper.EliteShopperRankingEngine.QualifyingPayment;

class EliteShopperRankingEngineTests {
    private final EliteShopperRankingEngine engine = new EliteShopperRankingEngine();

    @Test
    void movesTheFirstAchieverUpAndReleasesThirdPrize() {
        var rules = new EventRules(money("15000"), money("13000"), money("10000"));
        var payments = List.of(
                payment(1, "10000", "2026-07-01T10:00:00Z", 1),
                payment(2, "10000", "2026-07-01T11:00:00Z", 2),
                payment(1, "5000", "2026-07-02T10:00:00Z", 3));

        var standings = engine.calculate(rules, payments);

        assertEquals(1, standings.stream().filter(s -> s.userId() == 1).findFirst().orElseThrow().prizePosition());
        assertEquals(3, standings.stream().filter(s -> s.userId() == 2).findFirst().orElseThrow().prizePosition());
    }

    @Test
    void ranksEqualTotalsByTheEarlierFinalPayment() {
        var rules = new EventRules(money("15000"), money("13000"), money("10000"));
        var standings = engine.calculate(rules, List.of(
                payment(8, "9000", "2026-08-02T10:00:00Z", 8),
                payment(7, "9000", "2026-08-01T10:00:00Z", 7)));

        assertEquals(List.of(7L, 8L), standings.stream().map(EliteShopperRankingEngine.Standing::userId).toList());
    }

    @Test
    void resolvesEqualCrossingTimesByTransactionIdBeforeCustomerId() {
        var rules = new EventRules(money("15000"), money("13000"), money("10000"));
        var at = "2026-08-01T10:00:00Z";

        var standings = engine.calculate(rules, List.of(
                payment(1, "15000", at, 20),
                payment(9, "15000", at, 10)));

        assertEquals(1, standings.stream().filter(s -> s.userId() == 9).findFirst().orElseThrow().prizePosition());
        assertEquals(2, standings.stream().filter(s -> s.userId() == 1).findFirst().orElseThrow().prizePosition());
    }

    private QualifyingPayment payment(long user, String amount, String at, long transaction) {
        return new QualifyingPayment(user, user, "Customer " + user, money(amount), Instant.parse(at), transaction);
    }
    private BigDecimal money(String value) { return new BigDecimal(value); }
}
