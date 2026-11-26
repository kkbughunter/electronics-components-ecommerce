package com.astraval.ecommercebackend.modules.eliteshopper;

import java.math.BigDecimal;

import com.astraval.ecommercebackend.modules.product.Product;
import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "elite_shopper_prizes", uniqueConstraints = @UniqueConstraint(name = "uk_elite_prize_position", columnNames = {"event_id", "position"}))
public class EliteShopperPrize {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "event_id", nullable = false) private EliteShopperEvent event;
    @Column(nullable = false) private int position;
    @Column(name = "qualifying_amount", nullable = false, precision = 14, scale = 2) private BigDecimal qualifyingAmount;
    @Column(name = "prize_text", nullable = false, length = 500) private String prizeText;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "product_id", nullable = false) private Product product;
}
