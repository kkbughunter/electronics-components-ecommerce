package com.astraval.ecommercebackend.modules.cart.dto;

public record CartCheckoutResponse(
        String checkoutId, String status, OrderReference order, Object payment,
        java.math.BigDecimal totalAmount, String currency, String message,
        String reservationId, java.time.LocalDateTime expiresAt) {
    public CartCheckoutResponse(String checkoutId, String status, OrderReference order, Object payment,
            java.math.BigDecimal totalAmount, String currency, String message) {
        this(checkoutId, status, order, payment, totalAmount, currency, message, checkoutId, null);
    }
    public record OrderReference(Long orderId, String orderNumber) {}
}
