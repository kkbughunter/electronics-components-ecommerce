package com.astraval.ecommercebackend.modules.backoffice.customer;
import java.math.BigDecimal;import java.time.LocalDateTime;import jakarta.persistence.*;import lombok.*;
@Entity @Table(name="customer_price_history") @Getter @Setter
public class CustomerPriceHistory {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;private Long productId;
 @Column(precision=12,scale=2) private BigDecimal oldPrice;@Column(precision=12,scale=2,nullable=false) private BigDecimal newPrice;
 private Long changedBy;private LocalDateTime changedAt=LocalDateTime.now();
}
