package com.astraval.ecommercebackend.modules.customer.dto;

import java.math.BigDecimal;

public record CustomerOrderMetrics(
        Long customerId,
        Long userId,
        Long orderCount,
        BigDecimal totalOrderValue) {
}
