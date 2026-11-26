package com.astraval.ecommercebackend.modules.eliteshopper;

import java.time.Instant;

import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "elite_shopper_events", indexes = @Index(name = "idx_elite_event_dates", columnList = "start_at,end_at"))
public class EliteShopperEvent {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false, unique = true, length = 120) private String slug;
    @Column(nullable = false, length = 160) private String name;
    @Column(nullable = false, columnDefinition = "TEXT") private String description;
    @Column(name = "start_at", nullable = false) private Instant startAt;
    @Column(name = "end_at", nullable = false) private Instant endAt;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20) private EliteShopperEventStatus status = EliteShopperEventStatus.DRAFT;
    @Column(name = "show_amounts", nullable = false) private boolean showAmounts;
    @Column(name = "published_at") private Instant publishedAt;
    @Column(name = "created_at", nullable = false) private Instant createdAt;
    @Column(name = "updated_at", nullable = false) private Instant updatedAt;

    @PrePersist void create() { var now = Instant.now(); createdAt = createdAt == null ? now : createdAt; updatedAt = now; }
    @PreUpdate void update() { updatedAt = Instant.now(); }
}
