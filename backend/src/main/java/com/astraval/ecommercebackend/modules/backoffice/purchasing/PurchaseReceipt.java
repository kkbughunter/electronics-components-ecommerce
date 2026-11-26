package com.astraval.ecommercebackend.modules.backoffice.purchasing;
import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
@Entity @Table(name="purchase_receipt") @Data
public class PurchaseReceipt {
@Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
private Long purchaseOrderId;
@Column(unique=true,nullable=false,length=80) private String requestKey;
@Column(length=64) private String requestHash;
private String supplierBillNumber;
private boolean reversed;
@Column(length=1000) private String note;
private Long createdBy;
private LocalDateTime createdAt = LocalDateTime.now();
@OneToMany(cascade=CascadeType.ALL,orphanRemoval=true) @JoinColumn(name="purchase_receipt_id",nullable=false)
@OrderBy("id asc") private List<PurchaseReceiptItem> items = new ArrayList<>();
}
