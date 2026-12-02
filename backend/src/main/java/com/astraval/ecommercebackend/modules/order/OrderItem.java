package com.astraval.ecommercebackend.modules.order;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import com.astraval.ecommercebackend.modules.product.Product;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Data;

@Data
@Entity
@Table(name = "order_items")
public class OrderItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "order_item_id")
    private Long orderItemId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    private Order order;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @Column(name = "product_name", length = 200, nullable = false)
    private String productName;

    @Column(name = "unit_price", precision = 10, scale = 2, nullable = false)
    private BigDecimal unitPrice;

    // Private inventory valuation; never part of customer-facing order or invoice DTOs.
    @com.fasterxml.jackson.annotation.JsonIgnore
    @Column(precision = 12, scale = 4)
    private BigDecimal purchaseCostAtSale;

    @com.fasterxml.jackson.annotation.JsonIgnore
    @Column(precision=20,scale=4)
    private BigDecimal inventoryCostTotal;
    @com.fasterxml.jackson.annotation.JsonIgnore
    @Column(length=160)
    private String stockMovementKey;
    @com.fasterxml.jackson.annotation.JsonIgnore
    private Boolean inventoryCostEstimated;

    public void recordInventoryCost(com.astraval.ecommercebackend.modules.backoffice.inventory.StockMovement movement) {
        inventoryCostTotal=movement.getTotalCost();stockMovementKey=movement.getOperationKey();
        inventoryCostEstimated=movement.isEstimatedCost();
        purchaseCostAtSale=inventoryCostTotal==null?null:inventoryCostTotal.divide(BigDecimal.valueOf(quantity),4,java.math.RoundingMode.HALF_UP);
    }

    @Column(name = "quantity", nullable = false)
    private Integer quantity;

    @Column(name = "line_total", precision = 12, scale = 2, nullable = false)
    private BigDecimal lineTotal;

    @Column(name = "created_dt", nullable = false)
    private LocalDateTime createdDt;

    @PrePersist
    void onCreate() {
        if (createdDt == null) {
            createdDt = LocalDateTime.now();
        }
    }
}
