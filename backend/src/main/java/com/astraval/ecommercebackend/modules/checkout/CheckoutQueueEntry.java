package com.astraval.ecommercebackend.modules.checkout;

import java.time.LocalDateTime;
import jakarta.persistence.*;
import lombok.Data;

@Data
@Entity
@Table(name = "checkout_queue", indexes = {
    @Index(name = "idx_checkout_queue_item", columnList = "item_id"),
    @Index(name = "idx_checkout_queue_expiry", columnList = "expires_at"),
    @Index(name = "idx_checkout_queue_session", columnList = "checkout_id"),
    @Index(name = "idx_checkout_queue_active", columnList = "item_id,status,expires_at")
})
public class CheckoutQueueEntry {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "item_id", nullable = false)
    private com.astraval.ecommercebackend.modules.product.Product item;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "checkout_id", nullable = false, length = 36)
    private String checkoutId;

    @Column(nullable = false)
    private Integer quantity;

    @Convert(converter = CheckoutQueueStatusConverter.class)
    @Column(nullable = false, length = 20)
    private CheckoutQueueStatus status = CheckoutQueueStatus.RESERVED;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
