package com.astraval.ecommercebackend.modules.checkout;

import static org.mockito.Mockito.*;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;
import com.astraval.ecommercebackend.modules.coupon.CouponService;

class CheckoutQueueExpiryJobTests {
    @Test void reconcilesEachExpiringCheckoutBeforeReleasingReservations() {
        var queue = mock(CheckoutQueueRepository.class);
        var coupons = mock(CouponService.class);
        var checkouts = mock(CheckoutService.class);
        var first = new CheckoutQueueEntry(); first.setCheckoutId("one");
        var duplicate = new CheckoutQueueEntry(); duplicate.setCheckoutId("one");
        var second = new CheckoutQueueEntry(); second.setCheckoutId("two");
        when(queue.findExpired(eq(CheckoutQueueStatus.RESERVED), any(LocalDateTime.class), any(Pageable.class)))
                .thenReturn(List.of(first, duplicate, second));

        new CheckoutQueueExpiryJob(queue, coupons, checkouts).expireReservations();

        var order = inOrder(checkouts, queue, coupons);
        order.verify(checkouts).reconcileForExpiry("one");
        order.verify(checkouts).reconcileForExpiry("two");
        order.verify(queue).expire(eq(CheckoutQueueStatus.RESERVED), eq(CheckoutQueueStatus.EXPIRED), any());
        order.verify(coupons).releaseExpired(any());
    }
}
