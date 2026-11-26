package com.astraval.ecommercebackend.modules.eliteshopper;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import org.springframework.stereotype.Component;

@Component
public class EliteShopperRankingEngine {
    public record EventRules(BigDecimal firstThreshold, BigDecimal secondThreshold, BigDecimal thirdThreshold) {}
    public record QualifyingPayment(long userId, Long customerId, String displayName, BigDecimal amount, Instant paidAt, long transactionId) {}
    public record Standing(long userId, Long customerId, String displayName, BigDecimal total, Instant lastPaymentAt,
            Instant firstCrossedAt, Instant secondCrossedAt, Instant thirdCrossedAt, int rank, Integer prizePosition) {}

    public List<Standing> calculate(EventRules rules, List<QualifyingPayment> payments) {
        Map<Long, MutableStanding> customers = new HashMap<>();
        payments.stream().sorted(Comparator.comparing(QualifyingPayment::paidAt).thenComparingLong(QualifyingPayment::transactionId)
                .thenComparingLong(QualifyingPayment::userId)).forEach(payment -> {
                    var standing = customers.computeIfAbsent(payment.userId(), id -> new MutableStanding(payment));
                    standing.total = standing.total.add(payment.amount());
                    standing.lastPaymentAt = payment.paidAt();
                    if (standing.first == null && standing.total.compareTo(rules.firstThreshold()) >= 0) { standing.first = payment.paidAt(); standing.firstTransaction=payment.transactionId(); }
                    if (standing.second == null && standing.total.compareTo(rules.secondThreshold()) >= 0) { standing.second = payment.paidAt(); standing.secondTransaction=payment.transactionId(); }
                    if (standing.third == null && standing.total.compareTo(rules.thirdThreshold()) >= 0) { standing.third = payment.paidAt(); standing.thirdTransaction=payment.transactionId(); }
                });

        var ranked = new ArrayList<>(customers.values());
        ranked.sort(Comparator.comparing((MutableStanding s) -> s.total).reversed()
                .thenComparing(s -> s.lastPaymentAt).thenComparingLong(s -> s.userId));
        for (int i=0;i<ranked.size();i++) ranked.get(i).rank=i+1;

        Set<Long> assigned = new HashSet<>();
        assign(ranked, assigned, 1); assign(ranked, assigned, 2); assign(ranked, assigned, 3);
        return ranked.stream().map(MutableStanding::freeze).toList();
    }

    private void assign(List<MutableStanding> standings, Set<Long> assigned, int position) {
        standings.stream().filter(s -> !assigned.contains(s.userId) && s.crossing(position) != null)
                .min(Comparator.comparing((MutableStanding s) -> s.crossing(position)).thenComparingLong(s -> s.crossingTransaction(position)).thenComparingLong(s -> s.userId))
                .ifPresent(s -> { s.prizePosition=position; assigned.add(s.userId); });
    }

    private static final class MutableStanding {
        final long userId; final Long customerId; final String displayName;
        BigDecimal total=BigDecimal.ZERO; Instant lastPaymentAt; Instant first; Instant second; Instant third;
        long firstTransaction; long secondTransaction; long thirdTransaction;
        int rank; Integer prizePosition;
        MutableStanding(QualifyingPayment p) { userId=p.userId(); customerId=p.customerId(); displayName=p.displayName(); }
        Instant crossing(int position) { return position==1 ? first : position==2 ? second : third; }
        long crossingTransaction(int position) { return position==1 ? firstTransaction : position==2 ? secondTransaction : thirdTransaction; }
        Standing freeze() { return new Standing(userId,customerId,displayName,total,lastPaymentAt,first,second,third,rank,prizePosition); }
    }
}
