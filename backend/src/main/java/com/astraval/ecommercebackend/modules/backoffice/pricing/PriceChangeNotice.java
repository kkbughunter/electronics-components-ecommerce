package com.astraval.ecommercebackend.modules.backoffice.pricing;
import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
@Entity @Table(name="price_change_notice") @Data
public class PriceChangeNotice {
@Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
@Column(unique=true) private Long orderId;
private Long actorId;
@Column(precision=14,scale=2) private BigDecimal catalogSubtotal;
@Column(precision=14,scale=2) private BigDecimal agreedSubtotal;
@Column(length=1000) private String reason;
private LocalDateTime createdAt = LocalDateTime.now();
}
