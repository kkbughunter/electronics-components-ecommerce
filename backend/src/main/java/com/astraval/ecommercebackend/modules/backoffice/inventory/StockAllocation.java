package com.astraval.ecommercebackend.modules.backoffice.inventory;
import jakarta.persistence.*;
import lombok.Data;
import java.math.BigDecimal;
@Entity @Table(name="stock_allocation") @Data
public class StockAllocation {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="lot_id") private StockLot lot;
    private int quantity;
    @Column(precision=16,scale=4) private BigDecimal unitCost;
    private boolean estimatedCost;
}
