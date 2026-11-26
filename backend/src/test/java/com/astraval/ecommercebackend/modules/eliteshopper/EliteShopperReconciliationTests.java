package com.astraval.ecommercebackend.modules.eliteshopper;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.time.*;
import java.util.List;
import org.junit.jupiter.api.Test;

import com.astraval.ecommercebackend.modules.order.*;
import com.astraval.ecommercebackend.modules.payment.*;
import com.astraval.ecommercebackend.modules.user.User;

class EliteShopperReconciliationTests {
    @Test
    void cancelledOrdersDoNotContributeToStandings() {
        var event = new EliteShopperEvent(); event.setId(1L); event.setStartAt(Instant.parse("2026-07-01T00:00:00Z"));
        event.setEndAt(Instant.parse("2026-12-31T23:59:59Z")); event.setStatus(EliteShopperEventStatus.PUBLISHED);
        var order = new Order(); order.setOrderId(9L); order.setStatus(OrderStatus.CANCELLED); order.setPaymentStatus(PaymentStatus.PAID);
        var user = new User(); user.setUserId(4L); user.setEmail("shopper@example.com"); order.setUser(user);
        var transaction = new PaymentTransaction(); transaction.setPaymentTransactionId(11L); transaction.setOrder(order);
        transaction.setStatus(PaymentTransactionStatus.PAID); transaction.setAmount(new BigDecimal("15000"));
        transaction.setCreatedDt(LocalDateTime.of(2026, 8, 1, 10, 0));

        var events=mock(EliteShopperEventRepository.class); var prizes=mock(EliteShopperPrizeRepository.class);
        var achievements=mock(EliteShopperAchievementRepository.class); var payments=mock(PaymentTransactionRepository.class);
        var tracking=mock(PaymentStatusTrackingRepository.class);
        when(events.lockById(1L)).thenReturn(java.util.Optional.of(event));
        when(prizes.findByEventIdOrderByPositionAsc(1L)).thenReturn(prizes(event));
        when(payments.findEliteShopperCandidates(anyCollection(),eq(PaymentStatus.PAID),anyCollection(),any(LocalDateTime.class))).thenReturn(List.of(transaction));
        var service = new EliteShopperReconciliationService(events, prizes, achievements, payments, tracking, new EliteShopperRankingEngine());

        assertTrue(service.reconcile(1L).isEmpty());
    }

    @Test
    void choosesAuthoritativeEarliestSuccessBeforeApplyingEventWindow() {
        var event = new EliteShopperEvent(); event.setId(1L); event.setStartAt(Instant.parse("2026-07-01T00:00:00Z"));
        event.setEndAt(Instant.parse("2026-12-31T23:59:59Z")); event.setStatus(EliteShopperEventStatus.PUBLISHED);
        var order = new Order(); order.setOrderId(9L); order.setStatus(OrderStatus.PLACED); order.setPaymentStatus(PaymentStatus.PAID);
        var user = new User(); user.setUserId(4L); user.setEmail("shopper@example.com"); order.setUser(user);
        var before=transaction(10L,order,LocalDateTime.of(2026,7,1,4,0));
        var retry=transaction(11L,order,LocalDateTime.of(2026,7,1,10,0));
        var events=mock(EliteShopperEventRepository.class); var prizes=mock(EliteShopperPrizeRepository.class);
        var achievements=mock(EliteShopperAchievementRepository.class); var payments=mock(PaymentTransactionRepository.class);
        var tracking=mock(PaymentStatusTrackingRepository.class);
        when(events.lockById(1L)).thenReturn(java.util.Optional.of(event));
        when(prizes.findByEventIdOrderByPositionAsc(1L)).thenReturn(prizes(event));
        when(payments.findEliteShopperCandidates(anyCollection(),eq(PaymentStatus.PAID),anyCollection(),any(LocalDateTime.class))).thenReturn(List.of(before,retry));
        when(tracking.findByPaymentTransactionPaymentTransactionIdInOrderByEventTimeAsc(anyCollection())).thenReturn(List.of());
        var service = new EliteShopperReconciliationService(events, prizes, achievements, payments, tracking, new EliteShopperRankingEngine());

        assertTrue(service.reconcile(1L).isEmpty());
    }

    private PaymentTransaction transaction(long id,Order order,LocalDateTime created){var transaction=new PaymentTransaction();transaction.setPaymentTransactionId(id);transaction.setOrder(order);transaction.setStatus(PaymentTransactionStatus.PAID);transaction.setAmount(new BigDecimal("15000"));transaction.setCreatedDt(created);return transaction;}

    private List<EliteShopperPrize> prizes(EliteShopperEvent event) {
        return java.util.stream.IntStream.rangeClosed(1,3).mapToObj(position -> { var p=new EliteShopperPrize(); p.setEvent(event); p.setPosition(position);
            p.setQualifyingAmount(new BigDecimal(position==1?"15000":position==2?"13000":"10000")); return p; }).toList();
    }
}
