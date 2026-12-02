package com.astraval.ecommercebackend.modules.backoffice.inventory;
import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity @Table(name="stock_lot", indexes=@Index(name="idx_stock_lot_product", columnList="productId")) @Data
public class StockLot {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(nullable=false) private Long productId;
    private int originalQuantity;
    private int remainingQuantity;
    @Column(precision=16,scale=4) private BigDecimal unitCost;
    @Column(nullable=false,length=40) private String source;
    private boolean estimatedCost;
    private boolean superseded;
    private Long purchaseOrderId;
    private Long vendorId;
    private Long actorId;
    @Column(length=500) private String reference;
    private LocalDateTime createdAt=LocalDateTime.now();
}
