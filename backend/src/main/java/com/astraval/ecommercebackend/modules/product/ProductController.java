package com.astraval.ecommercebackend.modules.product;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.astraval.ecommercebackend.common.util.ApiResponse;
import com.astraval.ecommercebackend.common.util.ApiResponseFactory;
import com.astraval.ecommercebackend.modules.product.dto.CategoryProductsPageResponse;
import com.astraval.ecommercebackend.modules.product.dto.CreateProductRequest;
import com.astraval.ecommercebackend.modules.product.dto.ProductDetailResponse;
import com.astraval.ecommercebackend.modules.product.dto.ProductPageResponse;
import com.astraval.ecommercebackend.modules.product.dto.ProductResponse;
import com.astraval.ecommercebackend.modules.product.dto.UpdateProductRequest;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping
@Tag(name = "Product APIs", description = "Operations related to products")
public class ProductController {

    private final ProductService productService;
    private final com.astraval.ecommercebackend.modules.catalog.CatalogQueryService catalog;

    public ProductController(ProductService productService, com.astraval.ecommercebackend.modules.catalog.CatalogQueryService catalog) {
        this.catalog = catalog;
        this.productService = productService;
    }

    @GetMapping("/api/products")
    @Operation(summary = "List all products")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<ProductPageResponse>> getAllProducts(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String stock,
            @RequestParam(required = false) Integer categoryId,
            @RequestParam(required = false) java.math.BigDecimal gst,
            @RequestParam(required = false) java.math.BigDecimal minPrice,
            @RequestParam(required = false) java.math.BigDecimal maxPrice,
            @RequestParam(required = false) String tag) {
        var filter = ProductService.adminProductFilter(status, stock, categoryId, gst, minPrice, maxPrice, tag);
        return ResponseEntity.ok(
                ApiResponseFactory.ok(productService.getAllProducts(page, size, q, sort, filter), "Products fetched successfully"));
    }

    @GetMapping("/api/products/active")
    @Operation(summary = "List all active products")
    public ResponseEntity<ApiResponse<ProductPageResponse>> getAllActiveProducts(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String q) {
        return ResponseEntity.ok(
                ApiResponseFactory.ok(catalog.activeProducts(page, size, q), "Active products fetched successfully"));
    }

    @GetMapping("/api/products/creation-vendors")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<java.util.List<ProductService.CreationVendor>>> getCreationVendors() {
        return ResponseEntity.ok(ApiResponseFactory.ok(productService.getCreationVendors(), "Active vendors fetched successfully"));
    }

    @PostMapping("/api/products")
    @Operation(summary = "Create product")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<ProductResponse>> createProduct(@Valid @RequestBody CreateProductRequest request) {
        ProductResponse response = productService.createProduct(request);
        return ResponseEntity.status(201).body(ApiResponseFactory.created(response, "Product created successfully"));
    }

    @PutMapping("/api/products/{productId}")
    @Operation(summary = "Update product details")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<ProductResponse>> updateProduct(
            @PathVariable Long productId,
            @Valid @RequestBody UpdateProductRequest request) {
        ProductResponse response = productService.updateProduct(productId, request);
        return ResponseEntity.ok(ApiResponseFactory.ok(response, "Product updated successfully"));
    }

    @PatchMapping("/api/products/{productId}/activate")
    @Operation(summary = "Activate product")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<ProductResponse>> activateProduct(@PathVariable Long productId) {
        ProductResponse response = productService.activateProduct(productId);
        return ResponseEntity.ok(ApiResponseFactory.ok(response, "Product activated successfully"));
    }

    @PatchMapping("/api/products/{productId}/deactivate")
    @Operation(summary = "Deactivate product")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<ProductResponse>> deactivateProduct(@PathVariable Long productId) {
        ProductResponse response = productService.deactivateProduct(productId);
        return ResponseEntity.ok(ApiResponseFactory.ok(response, "Product deactivated successfully"));
    }

    @GetMapping("/api/products/{productId}/details")
    @Operation(summary = "View full product details")
    public ResponseEntity<ApiResponse<ProductDetailResponse>> getProductDetails(@PathVariable Long productId) {
        ProductDetailResponse response = catalog.details(productId);
        return ResponseEntity.ok(ApiResponseFactory.ok(response, "Product details fetched successfully"));
    }

    @GetMapping("/api/products/category/{categoryId}")
    @Operation(summary = "View products by category")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<ProductPageResponse>> getProductsByCategory(
            @PathVariable Integer categoryId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String q) {
        ProductPageResponse response = productService.getProductsByCategory(categoryId, page, size, q);
        return ResponseEntity.ok(ApiResponseFactory.ok(response, "Category products fetched successfully"));
    }

    @GetMapping("/api/products/category/{categoryId}/active")
    @Operation(summary = "View active products by category")
    public ResponseEntity<ApiResponse<ProductPageResponse>> getActiveProductsByCategory(
            @PathVariable Integer categoryId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String q) {
        ProductPageResponse response = catalog.activeCategoryProducts(categoryId, page, size, q);
        return ResponseEntity.ok(ApiResponseFactory.ok(response, "Active category products fetched successfully"));
    }

    @GetMapping("/api/categories/active/products")
    @Operation(summary = "Search active categories with active products")
    public ResponseEntity<ApiResponse<CategoryProductsPageResponse>> getActiveCategoriesWithActiveProducts(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String q) {
        CategoryProductsPageResponse response = catalog.activeCategories(page, size, q);
        return ResponseEntity.ok(ApiResponseFactory.ok(response, "Active categories and products fetched successfully"));
    }

    @GetMapping("/api/admin/categories/products")
    @Operation(summary = "Admin: search all categories with all products")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<CategoryProductsPageResponse>> getAllCategoriesWithAllProductsForAdmin(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String q) {
        CategoryProductsPageResponse response = productService.getAllCategoriesWithAllProductsForAdmin(page, size, q);
        return ResponseEntity.ok(ApiResponseFactory.ok(response, "All categories and products fetched successfully"));
    }
}
