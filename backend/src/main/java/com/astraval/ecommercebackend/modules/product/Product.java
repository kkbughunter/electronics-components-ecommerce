package com.astraval.ecommercebackend.modules.product;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import com.astraval.ecommercebackend.modules.category.Category;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Data;

@Data
@Entity
@jakarta.persistence.EntityListeners(com.astraval.ecommercebackend.modules.catalog.CatalogCacheInvalidator.class)
@Table(name = "products")
public class Product {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "product_id")
    private Long productId;

    @Column(name = "name", length = 200, nullable = false)
    private String name;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "price", precision = 10, scale = 2, nullable = false)
    private BigDecimal price;

    @Column(name = "max_price", precision = 10, scale = 2)
    private BigDecimal maxPrice;

    @Column(name = "gst_percentage", precision = 5, scale = 2, nullable = false)
    private BigDecimal gstPercentage = BigDecimal.ZERO;

    @Column(name = "purchase_cost", precision = 12, scale = 4)
    private BigDecimal purchaseCost;
    @Column(precision=12,scale=4) private BigDecimal latestPurchaseCost;
    @Column(precision=12,scale=4) private BigDecimal averagePurchaseCost;
    @Column(name = "hsn_code", length = 8)
    private String hsnCode;
    @Column(name = "base_unit", length = 20)
    private String baseUnit = "PCS";
    @jakarta.persistence.Version
    private Long version;

    @Column(name = "stock_quantity", nullable = false)
    private Integer stockQuantity = 0;

    @Column(name = "width_cm", precision = 10, scale = 2)
    private BigDecimal widthCm = BigDecimal.ZERO;

    @Column(name = "height_cm", precision = 10, scale = 2)
    private BigDecimal heightCm = BigDecimal.ZERO;

    @Column(name = "weight_kg", precision = 10, scale = 3)
    private BigDecimal weightKg = BigDecimal.ZERO;

    @Column(name = "main_image_upload_id", length = 36)
    private String mainImageUploadId;

    @Enumerated(EnumType.STRING)
    @Column(name = "product_tag", length = 30)
    private ProductTag productTag;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private Category category;

    @Column(name = "is_active", nullable = false)
    private Boolean isActive = true;

    /**
     * Hidden from storefront listings and search (still sellable and reachable by id).
     * Set on Our Product variants other than the one that represents the product in the catalog.
     */
    @Column(name = "catalog_hidden")
    private Boolean catalogHidden;

    /** Set on the variant products of an Our Product that is announced but not orderable yet. */
    @Column(name = "coming_soon")
    private Boolean comingSoon;

    @Column(name = "created_by")
    private Long createdBy;

    @Column(name = "created_dt", nullable = false)
    private LocalDateTime createdDt;

    @Column(name = "modified_by")
    private Long modifiedBy;

    @Column(name = "modified_dt")
    private LocalDateTime modifiedDt;

    @PrePersist
    void onCreate() {
        if (createdDt == null) {
            createdDt = LocalDateTime.now();
        }
        if (isActive == null) {
            isActive = true;
        }
        if (stockQuantity == null) {
            stockQuantity = 0;
        }
        if (gstPercentage == null) {
            gstPercentage = BigDecimal.ZERO;
        }
        if (widthCm == null) {
            widthCm = BigDecimal.ZERO;
        }
        if (heightCm == null) {
            heightCm = BigDecimal.ZERO;
        }
        if (weightKg == null) {
            weightKg = BigDecimal.ZERO;
        }
        if (maxPrice == null) {
            maxPrice = price;
        }
    }

    @PreUpdate
    void onUpdate() {
        modifiedDt = LocalDateTime.now();
        if (isActive == null) {
            isActive = true;
        }
        if (stockQuantity == null) {
            stockQuantity = 0;
        }
        if (gstPercentage == null) {
            gstPercentage = BigDecimal.ZERO;
        }
        if (widthCm == null) {
            widthCm = BigDecimal.ZERO;
        }
        if (heightCm == null) {
            heightCm = BigDecimal.ZERO;
        }
        if (weightKg == null) {
            weightKg = BigDecimal.ZERO;
        }
        if (maxPrice == null) {
            maxPrice = price;
        }
    }
}
