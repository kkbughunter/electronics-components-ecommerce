package com.astraval.ecommercebackend.modules.cart.dto;

public record CartCheckoutResponse(
        String checkoutId, String status, OrderReference order, Object payment,
        java.math.BigDecimal totalAmount, java.math.BigDecimal baseTotalAmount,
        java.math.BigDecimal paymentFeePercentage, java.math.BigDecimal paymentFeeAmount,
        java.math.BigDecimal paymentFeeGstPercentage, java.math.BigDecimal paymentFeeGstAmount,
        String feeBreakdownVersion,
        String currency, String message,
        String reservationId, java.time.LocalDateTime expiresAt) {
    public CartCheckoutResponse(String checkoutId, String status, OrderReference order, Object payment,
            java.math.BigDecimal totalAmount, String currency, String message) {
        this(checkoutId, status, order, payment, totalAmount, totalAmount, java.math.BigDecimal.ZERO,
                java.math.BigDecimal.ZERO, java.math.BigDecimal.ZERO, java.math.BigDecimal.ZERO,
                "LEGACY_COMBINED", currency, message, checkoutId, null);
    }
    public record OrderReference(Long orderId, String orderNumber) {}
}
