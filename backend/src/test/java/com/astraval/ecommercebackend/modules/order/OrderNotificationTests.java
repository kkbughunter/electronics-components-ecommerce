package com.astraval.ecommercebackend.modules.order;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import com.astraval.ecommercebackend.common.util.EmailUtil;
import com.astraval.ecommercebackend.modules.order.dto.OrderDetailResponse;
import com.astraval.ecommercebackend.modules.order.dto.OrderItemResponse;
import com.astraval.ecommercebackend.modules.user.role.UserRoleMapRepository;

class OrderNotificationTests {
    @Test void emailsEachAdminOnceWithOrderAndItemDetails() {
        var roles = mock(UserRoleMapRepository.class);
        var mail = mock(EmailUtil.class);
        when(roles.findActiveOrderNotificationEmails()).thenReturn(
                List.of("admin@example.com", "super@example.com", "ADMIN@example.com"));
        new OrderNotificationService(roles, mail, Runnable::run).onOrderPlaced(new OrderPlacedEvent(order()));
        var body = ArgumentCaptor.forClass(String.class);
        verify(mail).sendTextEmail(eq("admin@example.com"), eq("New order ORD-42"), body.capture());
        verify(mail).sendTextEmail(eq("super@example.com"), eq("New order ORD-42"), anyString());
        verifyNoMoreInteractions(mail);
        assertTrue(body.getValue().contains("buyer@example.com"));
        assertTrue(body.getValue().contains("Arduino Uno"));
        assertTrue(body.getValue().contains("Quantity: 2"));
        assertTrue(body.getValue().contains("Unit price: INR 500.00"));
        assertTrue(body.getValue().contains("Line total: INR 1000.00"));
        assertTrue(body.getValue().contains("Total: INR 1230.00"));
        assertTrue(body.getValue().contains("Payment status: PENDING"));
    }

    @Test void mailFailureDoesNotPreventOtherRecipientsOrFailCheckout() {
        var roles = mock(UserRoleMapRepository.class);
        var mail = mock(EmailUtil.class);
        when(roles.findActiveOrderNotificationEmails()).thenReturn(List.of("admin@example.com", "super@example.com"));
        when(mail.sendTextEmail(eq("admin@example.com"), anyString(), anyString()))
                .thenThrow(new IllegalStateException("SMTP unavailable"));
        assertDoesNotThrow(() -> new OrderNotificationService(roles, mail, Runnable::run).onOrderPlaced(new OrderPlacedEvent(order())));
        verify(mail).sendTextEmail(eq("super@example.com"), anyString(), anyString());
    }

    @Test void queuesDeliveryWithoutSendingOnCheckoutThread() {
        var roles = mock(UserRoleMapRepository.class);
        var mail = mock(EmailUtil.class);
        var queued = new java.util.ArrayList<Runnable>();
        when(roles.findActiveOrderNotificationEmails()).thenReturn(List.of("admin@example.com"));
        new OrderNotificationService(roles, mail, queued::add).onOrderPlaced(new OrderPlacedEvent(order()));
        verifyNoInteractions(mail, roles);
        assertEquals(1, queued.size());
        queued.getFirst().run();
        verify(mail).sendTextEmail(eq("admin@example.com"), eq("New order ORD-42"), anyString());
    }

    private OrderDetailResponse order() {
        var order = mock(OrderDetailResponse.class);
        when(order.orderNumber()).thenReturn("ORD-42");
        when(order.userEmail()).thenReturn("buyer@example.com");
        when(order.currency()).thenReturn("INR");
        when(order.paymentStatus()).thenReturn(PaymentStatus.PENDING);
        when(order.totalAmount()).thenReturn(new BigDecimal("1230.00"));
        when(order.items()).thenReturn(List.of(new OrderItemResponse(1L, 2L, "Arduino Uno",
                new BigDecimal("500.00"), 2, new BigDecimal("1000.00"))));
        return order;
    }
}
