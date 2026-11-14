package com.astraval.ecommercebackend.modules.product.dto;

import java.math.BigDecimal;

import com.astraval.ecommercebackend.modules.product.ProductTag;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;

public record CreateProductRequest(
        @NotBlank(message = "Product name is required") @Size(max = 200, message = "Product name must be at most 200 characters") String name,
        @NotBlank(message = "Description is required") @Size(max = 10000, message = "Product description must be at most 10000 characters") String description,
        @NotNull(message = "Price is required") @DecimalMin(value = "0.00", message = "Price must be non-negative") @Digits(integer = 8, fraction = 2) BigDecimal price,
        @DecimalMin(value = "0.00", message = "Max price must be non-negative") @Digits(integer = 8, fraction = 2) BigDecimal maxPrice,
        @NotNull(message = "GST percentage is required") @DecimalMin(value = "0.00", message = "GST percentage must be non-negative") @DecimalMax(value = "100.00", message = "GST percentage cannot exceed 100") @Digits(integer = 3, fraction = 2) BigDecimal gstPercentage,
        @NotNull(message = "Stock quantity is required") @PositiveOrZero(message = "Stock quantity must be non-negative") Integer stockQuantity,
        @NotNull(message = "Width is required") @DecimalMin(value = "0.00", message = "Width must be non-negative") @Digits(integer = 8, fraction = 2) BigDecimal widthCm,
        @NotNull(message = "Height is required") @DecimalMin(value = "0.00", message = "Height must be non-negative") @Digits(integer = 8, fraction = 2) BigDecimal heightCm,
        @NotNull(message = "Weight is required") @DecimalMin(value = "0.00", message = "Weight must be non-negative") @Digits(integer = 7, fraction = 3) BigDecimal weightKg,
        @Size(max = 36, message = "Main image upload id must be at most 36 characters") String mainImageUploadId,
        ProductTag productTag,
        @NotNull(message = "Category is required") Integer categoryId,
        Boolean isActive,
        @NotBlank(message = "HSN code is required") @Pattern(regexp = "[0-9]{4}|[0-9]{6}|[0-9]{8}", message = "HSN must contain 4, 6 or 8 digits") String hsnCode,
        @NotNull(message = "Vendor is required") @Positive Long vendorId,
        @NotBlank(message = "Vendor product name is required") @Size(max = 255) String vendorProductName,
        @NotBlank(message = "Vendor unit is required") @Size(max = 20) String vendorUnit,
        @NotNull @Positive Integer piecesPerUnit,
        @NotNull(message = "Purchase unit price is required") @DecimalMin("0.00") @Digits(integer = 8, fraction = 2) BigDecimal purchaseUnitPrice) {
    // Export and legacy update rows do not contain private supplier pricing.
    public CreateProductRequest(String name, String description, BigDecimal price, BigDecimal maxPrice,
            BigDecimal gstPercentage, Integer stockQuantity, BigDecimal widthCm, BigDecimal heightCm,
            BigDecimal weightKg, String mainImageUploadId, ProductTag productTag, Integer categoryId, Boolean isActive) {
        this(name, description, price, maxPrice, gstPercentage, stockQuantity, widthCm, heightCm, weightKg,
                mainImageUploadId, productTag, categoryId, isActive, null, null, null, null, null, null);
    }
}
