package com.astraval.ecommercebackend.modules.backoffice.purchasing;
import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
@Entity @Table(name="purchase_order") @Data
public class PurchaseOrder {
@Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
@Version private Long version;
private int receiptCount;
@Column(unique=true) private String number;
private Long vendorId;
private String vendorName;
private String status = "DRAFT";
@Column(length=1000) private String notes;
private LocalDate expectedDate;
@Column(precision=14,scale=2) private BigDecimal deliveryPrice = BigDecimal.ZERO;
@Column(unique=true,length=80) private String creationRequestKey;
@Column(length=64) private String creationRequestHash;
@Column(precision=14,scale=2) private BigDecimal total;
private Long createdBy;
private LocalDateTime createdAt = LocalDateTime.now();
@OneToMany(cascade=CascadeType.ALL,orphanRemoval=true) @JoinColumn(name="purchase_order_id",nullable=false)
@OrderBy("id asc") private List<PurchaseOrderItem> items = new ArrayList<>();
}
