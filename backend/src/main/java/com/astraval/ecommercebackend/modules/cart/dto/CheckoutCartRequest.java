package com.astraval.ecommercebackend.modules.cart.dto;

import java.util.List;

import com.astraval.ecommercebackend.modules.checkout.ShippingMethod;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

public record CheckoutCartRequest(
        @NotEmpty(message = "At least one cart item must be selected for checkout") List<@NotNull(message = "Product id is required") Long> productIds,
        com.astraval.ecommercebackend.modules.payment.PaymentGateway gateway,
        String couponCode,
        ShippingMethod shippingMethod) {
    public CheckoutCartRequest(List<Long> productIds,
            com.astraval.ecommercebackend.modules.payment.PaymentGateway gateway) {
        this(productIds, gateway, null, null);
    }
    public CheckoutCartRequest(List<Long> productIds,
            com.astraval.ecommercebackend.modules.payment.PaymentGateway gateway, String couponCode) {
        this(productIds, gateway, couponCode, null);
    }
}
