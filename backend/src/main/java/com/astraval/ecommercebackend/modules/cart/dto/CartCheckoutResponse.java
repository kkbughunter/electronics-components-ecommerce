package com.astraval.ecommercebackend.modules.cart.dto;

public record CartCheckoutResponse(
        String checkoutId, String status, OrderReference order, Object payment,
        java.math.BigDecimal totalAmount, String currency, String message) {
    public record OrderReference(Long orderId, String orderNumber) {}
}
