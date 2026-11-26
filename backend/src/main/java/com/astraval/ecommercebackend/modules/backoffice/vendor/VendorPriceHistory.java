package com.astraval.ecommercebackend.modules.backoffice.vendor;
import java.math.BigDecimal;import java.time.LocalDateTime;import jakarta.persistence.*;import lombok.*;
@Entity @Table(name="vendor_price_history") @Getter @Setter
public class VendorPriceHistory {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;private Long vendorId;private Long productId;
 @Column(precision=12,scale=2) private BigDecimal oldUnitPrice;@Column(precision=12,scale=2,nullable=false) private BigDecimal newUnitPrice;
 private Long changedBy;private LocalDateTime changedAt=LocalDateTime.now();
}
