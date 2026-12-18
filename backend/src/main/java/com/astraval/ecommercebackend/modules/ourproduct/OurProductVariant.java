package com.astraval.ecommercebackend.modules.ourproduct;

import com.astraval.ecommercebackend.modules.product.Product;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

/**
 * One sellable option combination of an {@link OurProduct}, e.g. Color = Red.
 * Price, MRP, stock, manufacturing cost (purchase cost fields) and reviews live on its own {@link Product}
 * row, so cart, checkout, invoices and FIFO finance treat every variant as an ordinary product.
 * Uses identity equality: the service keeps variants in sets while it edits their products.
 */
@Getter
@Setter
@Entity
@Table(name = "our_product_variants")
public class OurProductVariant {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "our_product_id", nullable = false)
    private OurProduct ourProduct;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", unique = true, nullable = false)
    private Product product;

    @Column(name = "option1", length = 40)
    private String option1;

    @Column(name = "option2", length = 40)
    private String option2;

    @Column(name = "option3", length = 40)
    private String option3;

    /**
     * Ordered, comma-separated photos of this variant (uploads of the Our Product's default product), shown first
     * when it is selected, like a colour's photos on a marketplace. The first one is the cart thumbnail.
     */
    @Column(name = "image_ids", columnDefinition = "TEXT")
    private String imageIds;

    public java.util.List<String> imageIdList() {
        return imageIds == null || imageIds.isBlank() ? java.util.List.of() : java.util.Arrays.asList(imageIds.split(","));
    }

    @Column(name = "position", nullable = false)
    private int position;

    /**
     * True when Our Products created the product row. Removing such a variant deactivates the product;
     * a variant linked to a pre-existing catalog product is only unlinked.
     */
    @Column(name = "owns_product", nullable = false)
    private boolean ownsProduct;
}
