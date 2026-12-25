package com.astraval.ecommercebackend.modules.product;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface ProductSearchRepository {
    Page<Product> searchActiveProducts(String query, Pageable pageable);
    Page<Product> searchAllProducts(String query, Pageable pageable);
    Page<Product> searchAllProducts(String query, AdminProductFilter filter, Pageable pageable);
    Page<Product> searchProductsByCategory(Integer categoryId, String query, Pageable pageable);
    Page<Product> searchActiveProductsByCategory(Integer categoryId, String query, Pageable pageable);
}
