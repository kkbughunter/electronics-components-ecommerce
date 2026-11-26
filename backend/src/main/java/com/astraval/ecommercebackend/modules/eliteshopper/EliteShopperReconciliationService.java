package com.astraval.ecommercebackend.modules.eliteshopper;

import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.astraval.ecommercebackend.common.exception.*;
import com.astraval.ecommercebackend.modules.eliteshopper.EliteShopperRankingEngine.*;
import com.astraval.ecommercebackend.modules.order.*;
import com.astraval.ecommercebackend.modules.payment.*;

@Service
public class EliteShopperReconciliationService {
    private static final Set<PaymentTransactionStatus> SUCCESS = EnumSet.of(PaymentTransactionStatus.SUCCESS, PaymentTransactionStatus.CAPTURED, PaymentTransactionStatus.PAID);
    private static final Set<OrderStatus> EXCLUDED = EnumSet.of(OrderStatus.CANCELLED, OrderStatus.RETURNED, OrderStatus.REFUND_IN_PROCESS, OrderStatus.REFUNDED);
    private final EliteShopperEventRepository events; private final EliteShopperPrizeRepository prizes;
    private final EliteShopperAchievementRepository achievements; private final PaymentTransactionRepository payments;
    private final PaymentStatusTrackingRepository tracking; private final EliteShopperRankingEngine engine;

    public EliteShopperReconciliationService(EliteShopperEventRepository events, EliteShopperPrizeRepository prizes,
            EliteShopperAchievementRepository achievements, PaymentTransactionRepository payments,
            PaymentStatusTrackingRepository tracking, EliteShopperRankingEngine engine) {
        this.events=events; this.prizes=prizes; this.achievements=achievements; this.payments=payments; this.tracking=tracking; this.engine=engine;
    }

    @Transactional
    public List<Standing> reconcile(long eventId) {
        var event=events.lockById(eventId).orElseThrow(() -> new ResourceNotFoundException("Elite Shopper event not found"));
        var configured=prizes.findByEventIdOrderByPositionAsc(eventId);
        if(configured.size()!=3) throw new BadRequestException("Elite Shopper event requires three prizes");
        var rules=new EventRules(configured.get(0).getQualifyingAmount(),configured.get(1).getQualifyingAmount(),configured.get(2).getQualifyingAmount());
        var candidates=payments.findEliteShopperCandidates(SUCCESS,PaymentStatus.PAID,EXCLUDED,
                event.getEndAt().atZone(ZoneId.systemDefault()).toLocalDateTime());
        var ids=candidates.stream().map(PaymentTransaction::getPaymentTransactionId).filter(Objects::nonNull).toList();
        var trackingByTransaction=ids.isEmpty()?Map.<Long,List<PaymentStatusTracking>>of():tracking
                .findByPaymentTransactionPaymentTransactionIdInOrderByEventTimeAsc(ids).stream()
                .collect(java.util.stream.Collectors.groupingBy(t->t.getPaymentTransaction().getPaymentTransactionId()));
        Map<Long, Candidate> byOrder=new HashMap<>();
        for(var transaction:candidates) {
            var order=transaction.getOrder();
            if(order==null||order.getUser()==null||order.getPaymentStatus()!=PaymentStatus.PAID||EXCLUDED.contains(order.getStatus())||!SUCCESS.contains(transaction.getStatus())) continue;
            Instant paidAt=successfulAt(transaction,trackingByTransaction.getOrDefault(transaction.getPaymentTransactionId(),List.of()));
            var candidate=new Candidate(transaction,paidAt);
            byOrder.merge(order.getOrderId(),candidate,(a,b)->a.compareTo(b)<=0?a:b);
        }
        var inputs=byOrder.values().stream().filter(c->!c.paidAt().isBefore(event.getStartAt())&&!c.paidAt().isAfter(event.getEndAt())).map(c->{var tx=c.transaction();var order=tx.getOrder();BigDecimal amount=tx.getAmount()!=null?tx.getAmount():order.getTotalAmount();
            String name=order.getBuyerName()!=null&&!order.getBuyerName().isBlank()?order.getBuyerName():order.getUser().getEmail();
            return new QualifyingPayment(order.getUser().getUserId(),order.getCustomerId(),name,amount,c.paidAt(),tx.getPaymentTransactionId());}).toList();
        var result=engine.calculate(rules,inputs);
        achievements.deleteByEventId(eventId); achievements.flush(); var now=Instant.now();
        achievements.saveAll(result.stream().map(s->entity(event,s,now)).toList());
        return result;
    }

    @Transactional public void reconcileLiveAndCompleted() { for(var event:events.findByStatusIn(List.of(EliteShopperEventStatus.PUBLISHED,EliteShopperEventStatus.COMPLETED))) reconcile(event.getId()); }

    private Instant successfulAt(PaymentTransaction transaction,List<PaymentStatusTracking> statusHistory) {
        return statusHistory.stream()
                .filter(t->SUCCESS.contains(t.getNewStatus())).map(PaymentStatusTracking::getEventTime).filter(Objects::nonNull)
                .map(this::instant).min(Comparator.naturalOrder()).orElseGet(()->instant(transaction.getCreatedDt()));
    }
    private Instant instant(LocalDateTime value) { return value==null?Instant.EPOCH:value.atZone(ZoneId.systemDefault()).toInstant(); }
    private EliteShopperAchievement entity(EliteShopperEvent event,Standing s,Instant now){var a=new EliteShopperAchievement();a.setEvent(event);a.setUserId(s.userId());a.setCustomerId(s.customerId());a.setDisplayName(s.displayName());a.setValidPaidTotal(s.total());a.setLastPaymentAt(s.lastPaymentAt());a.setFirstCrossedAt(s.firstCrossedAt());a.setSecondCrossedAt(s.secondCrossedAt());a.setThirdCrossedAt(s.thirdCrossedAt());a.setRankPosition(s.rank());a.setPrizePosition(s.prizePosition());a.setRecalculatedAt(now);return a;}
    private record Candidate(PaymentTransaction transaction,Instant paidAt) implements Comparable<Candidate>{public int compareTo(Candidate other){int c=paidAt.compareTo(other.paidAt);return c!=0?c:Long.compare(transaction.getPaymentTransactionId(),other.transaction.getPaymentTransactionId());}}
}
