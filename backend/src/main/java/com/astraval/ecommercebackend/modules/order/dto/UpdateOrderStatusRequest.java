package com.astraval.ecommercebackend.modules.order.dto;

import java.time.LocalDate;

import com.astraval.ecommercebackend.modules.order.Courier;
import com.astraval.ecommercebackend.modules.order.OrderStatus;
import com.astraval.ecommercebackend.modules.order.PaymentStatus;

import jakarta.validation.constraints.NotNull;

/** courier and awbNumber go together; leave both out to keep the order's current shipment details. */
public record UpdateOrderStatusRequest(
        @NotNull(message = "Order status is required") OrderStatus status,
        PaymentStatus paymentStatus,
        LocalDate expectedDeliveryDate,
        String location,
        String note,
        Courier courier,
        String awbNumber) {
}
