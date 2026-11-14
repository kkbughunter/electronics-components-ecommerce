package com.astraval.ecommercebackend.modules.checkout;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

@Converter
public class CheckoutQueueStatusConverter implements AttributeConverter<CheckoutQueueStatus, String> {
    @Override public String convertToDatabaseColumn(CheckoutQueueStatus value) {
        return value == null ? null : value.name().toLowerCase(java.util.Locale.ROOT);
    }
    @Override public CheckoutQueueStatus convertToEntityAttribute(String value) {
        return value == null ? null : CheckoutQueueStatus.valueOf(value.toUpperCase(java.util.Locale.ROOT));
    }
}
