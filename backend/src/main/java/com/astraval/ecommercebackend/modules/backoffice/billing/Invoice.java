package com.astraval.ecommercebackend.modules.backoffice.billing;
import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
@Entity @Table(name="invoice") @Data
public class Invoice {
@Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
@Column(unique=true,nullable=false) private Long orderId;
@Column(unique=true,nullable=false,length=16) private String number;
private LocalDateTime issuedAt = LocalDateTime.now();
@Column(columnDefinition="TEXT",nullable=false) private String snapshot;
private boolean development;
}
