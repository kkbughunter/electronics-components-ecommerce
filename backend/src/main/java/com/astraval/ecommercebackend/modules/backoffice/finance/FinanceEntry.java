package com.astraval.ecommercebackend.modules.backoffice.finance;
import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;
import java.time.*;

@Entity @Table(name="finance_entry",indexes=@Index(name="idx_finance_entry_date",columnList="entryDate")) @Data
public class FinanceEntry {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(nullable=false,unique=true,length=80) private String requestKey;
    @Column(nullable=false) private LocalDate entryDate;
    @Enumerated(EnumType.STRING) @Column(nullable=false,length=40) private FinanceCategory category;
    @Column(nullable=false,precision=14,scale=2) private BigDecimal amount;
    @Column(nullable=false,length=200) private String reference;
    @Column(nullable=false,length=500) private String description;
    private Long orderId;
    private Long createdBy;
    private LocalDateTime createdAt=LocalDateTime.now();
    private Long voidedBy;
    private LocalDateTime voidedAt;
    @Column(length=500) private String voidReason;
}
