package com.astraval.ecommercebackend.modules.backoffice.vendor;
import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
@Entity @Table(name="vendor_product_price", uniqueConstraints=@UniqueConstraint(columnNames={"vendor_id","product_id"})) @Data
public class VendorProductPrice {
@Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
@Column(name="vendor_id",nullable=false) private Long vendorId;
@Column(name="product_id",nullable=false) private Long productId;
private String vendorProductName;
private String unit = "PCS";
private int piecesPerUnit = 1;
@Column(precision=12,scale=2,nullable=false) private BigDecimal unitPrice;
private boolean active = true;
private LocalDateTime updatedAt = LocalDateTime.now();
}
