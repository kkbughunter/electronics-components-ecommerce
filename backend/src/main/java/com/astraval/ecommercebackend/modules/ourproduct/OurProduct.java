package com.astraval.ecommercebackend.modules.ourproduct;

import java.time.LocalDateTime;

import com.astraval.ecommercebackend.modules.product.Product;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Data;

/**
 * A product designed and manufactured in-house, presented with an app-store style page.
 * It is created here (not picked from the catalog) and sold through one or more
 * {@link OurProductVariant}s, each backed by its own {@link Product} row that carries the commerce data.
 * {@code product} is the default variant: it anchors photos, the public URL and the catalog listing.
 */
@Data
@Entity
@Table(name = "our_products")
public class OurProduct {

    public enum VideoOrientation { HORIZONTAL, VERTICAL }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", unique = true, nullable = false)
    private Product product;

    /** Product name shown on the page; each variant's product is named "name (Red / XL)". Null on older pages. */
    @Column(name = "name", length = 120)
    private String name;

    /** Option names, e.g. "Color" or "Color|Size"; empty for a product without options. */
    @Column(name = "option_names", length = 200)
    private String optionNames;

    /** Free text; names separated by commas. */
    @Column(name = "developed_by", length = 300)
    private String developedBy;

    @Column(name = "about", columnDefinition = "TEXT")
    private String about;

    @Column(name = "main_image_id", length = 36)
    private String mainImageId;

    /** Ordered, comma-separated product image upload ids shown in the slider. */
    @Column(name = "gallery_image_ids", columnDefinition = "TEXT")
    private String galleryImageIds;

    /** Heading of the rich banner section shown after "About this product" (like a marketplace's manufacturer section). */
    @Column(name = "story_title", length = 80)
    private String storyTitle;

    /** JSON list of banner blocks: [{imageId, title, text, layout, theme}]. */
    @Column(name = "story_blocks", columnDefinition = "TEXT")
    private String storyBlocks;

    @Column(name = "youtube_url", length = 2000)
    private String youtubeUrl;

    @Enumerated(EnumType.STRING)
    @Column(name = "video_orientation", length = 12)
    private VideoOrientation videoOrientation = VideoOrientation.HORIZONTAL;

    @Column(name = "display_order")
    private Integer displayOrder;

    @Column(name = "published", nullable = false)
    private boolean published;

    /** Visible on the store page but not orderable until switched off. */
    @Column(name = "coming_soon")
    private Boolean comingSoon;

    /** While coming soon, show the price on the page (otherwise it is hidden from everyone but admins). */
    @Column(name = "show_price_when_coming_soon")
    private Boolean showPriceWhenComingSoon;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private String updatedBy;

    @PrePersist
    void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = createdAt;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
