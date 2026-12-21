package com.astraval.ecommercebackend.modules.order.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import com.astraval.ecommercebackend.modules.order.OrderStatus;
import com.astraval.ecommercebackend.modules.order.PaymentStatus;

public record OrderSummaryResponse(
        Long orderId,
        String orderNumber,
        OrderStatus status,
        PaymentStatus paymentStatus,
        BigDecimal totalAmount,
        String currency,
        LocalDateTime createdDt, String invoiceNumber, String source,
        Long couponId, String couponCode,
        Long customerId, String customerFirstName, String customerLastName, String customerEmail,
        String courierName, String awbNumber) {
}
