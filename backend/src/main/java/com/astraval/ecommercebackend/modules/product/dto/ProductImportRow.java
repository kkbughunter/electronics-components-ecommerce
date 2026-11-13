package com.astraval.ecommercebackend.modules.product.dto;

public record ProductImportRow(Long productId, CreateProductRequest product, Integer expectedStockQuantity) {
    public ProductImportRow(Long productId,CreateProductRequest product){this(productId,product,null);}
}
