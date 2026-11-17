package com.astraval.ecommercebackend.modules.customer.dto;

import java.time.LocalDateTime;
import java.math.BigDecimal;

public record CustomerListResponse(
        Long customerId,
        Long userId,
        String firstName,
        String lastName,
        String email,
        Boolean isActive,
        LocalDateTime createdAt,
        LocalDateTime lastLoginAt,
        String state,
        String customerType,
        Long orderCount,
        BigDecimal totalOrderValue) {
}
