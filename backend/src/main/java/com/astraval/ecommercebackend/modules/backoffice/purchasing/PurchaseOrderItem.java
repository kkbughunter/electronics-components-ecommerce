package com.astraval.ecommercebackend.modules.backoffice.purchasing;
import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
@Entity @Table(name="purchase_order_item") @Data
public class PurchaseOrderItem {
@Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
private Long productId;
private String productName;
private int quantity;
private String unit;
private int piecesPerUnit;
private int orderedPieces;
private int fulfilledPieces;
@Column(precision=12,scale=2) private BigDecimal unitPrice;
@Column(precision=14,scale=2) private BigDecimal total;
}
