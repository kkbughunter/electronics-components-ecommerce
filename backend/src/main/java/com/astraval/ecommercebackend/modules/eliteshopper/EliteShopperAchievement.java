package com.astraval.ecommercebackend.modules.eliteshopper;

import java.math.BigDecimal;
import java.time.Instant;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "elite_shopper_achievements", uniqueConstraints = {
        @UniqueConstraint(name = "uk_elite_achievement_customer", columnNames = {"event_id", "user_id"}),
        @UniqueConstraint(name = "uk_elite_achievement_prize", columnNames = {"event_id", "prize_position"})
}, indexes = @Index(name = "idx_elite_achievement_rank", columnList = "event_id,rank_position"))
public class EliteShopperAchievement {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "event_id", nullable = false) private EliteShopperEvent event;
    @Column(name = "user_id", nullable = false) private Long userId;
    @Column(name = "customer_id") private Long customerId;
    @Column(name = "display_name", nullable = false, length = 220) private String displayName;
    @Column(name = "valid_paid_total", nullable = false, precision = 14, scale = 2) private BigDecimal validPaidTotal;
    @Column(name = "last_payment_at") private Instant lastPaymentAt;
    @Column(name = "first_crossed_at") private Instant firstCrossedAt;
    @Column(name = "second_crossed_at") private Instant secondCrossedAt;
    @Column(name = "third_crossed_at") private Instant thirdCrossedAt;
    @Column(name = "rank_position", nullable = false) private int rankPosition;
    @Column(name = "prize_position") private Integer prizePosition;
    @Column(name = "recalculated_at", nullable = false) private Instant recalculatedAt;
}
