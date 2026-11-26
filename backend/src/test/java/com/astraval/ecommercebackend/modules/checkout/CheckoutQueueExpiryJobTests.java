package com.astraval.ecommercebackend.modules.checkout;

import static org.mockito.Mockito.*;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;
import com.astraval.ecommercebackend.modules.cart.dto.CartCheckoutResponse;

class CheckoutQueueExpiryJobTests {
    @Test void reconcilesEachExpiringCheckoutBeforeReleasingReservations() {
        var queue = mock(CheckoutQueueRepository.class);
        var checkouts = mock(CheckoutService.class);
        when(queue.findExpiredCheckoutIds(eq(CheckoutQueueStatus.RESERVED), any(LocalDateTime.class), isNull(), any(Pageable.class)))
                .thenReturn(List.of("one", "two"));
        when(queue.findExpiredCheckoutIds(eq(CheckoutQueueStatus.RESERVED), any(LocalDateTime.class), eq("two"), any(Pageable.class)))
                .thenReturn(List.of());
        var pending = mock(CartCheckoutResponse.class); when(pending.status()).thenReturn("PENDING");
        when(checkouts.reconcileForExpiry(anyString())).thenReturn(pending);

        new CheckoutQueueExpiryJob(queue, checkouts).expireReservations();

        var order = inOrder(checkouts);
        order.verify(checkouts).reconcileForExpiry("one");
        order.verify(checkouts).expireUnpaid("one");
        order.verify(checkouts).reconcileForExpiry("two");
        order.verify(checkouts).expireUnpaid("two");
        verify(queue, never()).expire(any(), any(), any());
    }
}
