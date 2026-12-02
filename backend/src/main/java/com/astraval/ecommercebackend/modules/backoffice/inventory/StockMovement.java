package com.astraval.ecommercebackend.modules.backoffice.inventory;
import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
@Entity @Table(name="stock_movement") @Data
public class StockMovement {
@Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
private Long productId;
private int pieces;
private int balance;
private String source;
@Column(unique=true,nullable=false,length=160) private String operationKey;
private Long actorId;
private LocalDateTime createdAt = LocalDateTime.now();
@Column(precision=20,scale=4) private BigDecimal totalCost;
// Nullable for existing databases upgraded with ddl-auto:update.
private Boolean estimatedCost;
private Boolean restored;
public boolean isEstimatedCost(){return Boolean.TRUE.equals(estimatedCost);}
public boolean isRestored(){return Boolean.TRUE.equals(restored);}
@com.fasterxml.jackson.annotation.JsonIgnore
@OneToMany(cascade=CascadeType.ALL) @JoinColumn(name="movement_id",nullable=false)
@OrderBy("id asc") private List<StockAllocation> allocations = new ArrayList<>();
}
