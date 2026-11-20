package com.astraval.ecommercebackend.modules.checkout;

import java.math.BigDecimal;
import com.astraval.ecommercebackend.modules.payment.PaymentGateway;

public record CheckoutQuoteResponse(
        PaymentGateway gateway,
        int totalItems,
        BigDecimal subtotalAmount,
        BigDecimal shippingFee,
        BigDecimal taxAmount,
        BigDecimal discountAmount,
        BigDecimal baseTotalAmount,
        BigDecimal paymentFeePercentage,
        BigDecimal paymentFeeAmount,
        BigDecimal totalAmount,
        String currency) {}
