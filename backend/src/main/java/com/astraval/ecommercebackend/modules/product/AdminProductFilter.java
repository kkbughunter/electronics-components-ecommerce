package com.astraval.ecommercebackend.modules.product;

import java.math.BigDecimal;

/**
 * Optional filters for the admin Products page. Every field is nullable: null means "not filtered".
 * status: ACTIVE | INACTIVE. stock: IN | OUT | LOW (1-5 pieces). tag: FLASH_SALES | TRENDING_PRODUCTS | NONE.
 */
public record AdminProductFilter(
        String status,
        String stock,
        Integer categoryId,
        BigDecimal gstPercentage,
        BigDecimal minPrice,
        BigDecimal maxPrice,
        String tag) {

    public static final int LOW_STOCK_LIMIT = 5;
}
