package com.astraval.ecommercebackend.modules.order.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.LocalDate;
import java.time.Instant;
import java.util.List;

import com.astraval.ecommercebackend.modules.address.dto.AddressResponse;
import com.astraval.ecommercebackend.modules.order.OrderStatus;
import com.astraval.ecommercebackend.modules.order.PaymentStatus;

public record OrderDetailResponse(
        Long orderId,
        String orderNumber,
        Long userId,
        String userEmail,
        Long customerId,
        String customerFirstName,
        String customerLastName,
        OrderStatus status,
        PaymentStatus paymentStatus,
        BigDecimal subtotalAmount,
        BigDecimal shippingFee,
        BigDecimal taxAmount,
        BigDecimal discountAmount,
        BigDecimal totalAmount,
        String currency,
        Long shippingAddressId,
        Long billingAddressId,
        String contactPhone,
        LocalDate expectedDeliveryDate,
        AddressResponse shippingAddress,
        AddressResponse billingAddress,
        LocalDateTime createdDt,
        LocalDateTime modifiedDt,
        List<OrderItemResponse> items,
        List<OrderTrackingResponse> tracking, String invoiceNumber, String source, String buyerAddress, String deliveryAddressSnapshot,
        com.astraval.ecommercebackend.modules.backoffice.billing.TaxService.Quote taxBreakdown,
        Long couponId, String couponCode, Instant couponActiveFrom, Instant couponActiveUntil,
        BigDecimal couponMinimumSubtotal, Integer couponGlobalUsageLimit, Integer couponPerCustomerUsageLimit,
        com.astraval.ecommercebackend.modules.checkout.ShippingMethod shippingMethod,
        /** Shipment details, null until the order is handed to a courier. */
        com.astraval.ecommercebackend.modules.order.Courier courier, String courierName, String awbNumber, String trackingUrl,
        /** Total pieces across all lines. */
        int totalQuantity,
        /** Latest payment attempt for the order; null when no payment was started. */
        PaymentSummary payment) {

    /** Gateway charges come from the payment transaction, not from the order. Fees are null until the gateway reports them. */
    public record PaymentSummary(String gateway, String status, String gatewayPaymentId,
            BigDecimal amount, BigDecimal gatewayFee, BigDecimal gatewayFeeGst) {
    }
}
