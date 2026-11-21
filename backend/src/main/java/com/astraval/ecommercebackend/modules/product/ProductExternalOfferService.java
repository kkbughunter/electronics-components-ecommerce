package com.astraval.ecommercebackend.modules.product;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.common.exception.ResourceNotFoundException;

@Service
public class ProductExternalOfferService {
    private static final BigDecimal MAX_PRICE = new BigDecimal("9999999999.99");
    private final ProductRepository products;
    private final ProductExternalOfferRepository offers;

    public ProductExternalOfferService(ProductRepository products, ProductExternalOfferRepository offers) {
        this.products = products;
        this.offers = offers;
    }

    public record Input(String storeName, String url, BigDecimal price, String note, boolean active) {}
    public record View(Long id, Long productId, String storeName, String url, BigDecimal price,
            String note, boolean active, LocalDateTime updatedAt) {}

    @Transactional(readOnly = true)
    public List<View> publicOffers(Long productId) {
        var product = productId == null ? null : products.findById(productId).orElse(null);
        if (product == null || !Boolean.TRUE.equals(product.getIsActive())) {
            throw new ResourceNotFoundException("Product not found");
        }
        return offers.findByProductIdAndActiveTrueOrderByPriceAscIdAsc(productId).stream().map(this::view).toList();
    }

    @Transactional(readOnly = true)
    public List<View> adminOffers(Long productId) {
        requireProduct(productId);
        return offers.findByProductIdOrderByPriceAscIdAsc(productId).stream().map(this::view).toList();
    }

    @Transactional
    public View save(Long productId, Long offerId, Input input) {
        requireProduct(productId);
        if (input == null) throw new BadRequestException("Offer details are required");
        var offer = offerId == null ? new ProductExternalOffer() : offers.findById(offerId)
                .filter(existing -> productId.equals(existing.getProductId()))
                .orElseThrow(() -> new ResourceNotFoundException("External offer not found"));

        offer.setProductId(productId);
        offer.setStoreName(required(input.storeName(), "Store name", 100));
        offer.setUrl(validUrl(input.url()));
        offer.setPrice(validPrice(input.price()));
        offer.setNote(optional(input.note(), 500));
        offer.setActive(input.active());
        return view(offers.save(offer));
    }

    @Transactional
    public void delete(Long productId, Long offerId) {
        requireProduct(productId);
        var offer = offers.findById(offerId)
                .filter(existing -> productId.equals(existing.getProductId()))
                .orElseThrow(() -> new ResourceNotFoundException("External offer not found"));
        offers.delete(offer);
    }

    private void requireProduct(Long productId) {
        if (productId == null || !products.existsById(productId)) {
            throw new ResourceNotFoundException("Product not found");
        }
    }

    private String validUrl(String value) {
        var url = required(value, "Offer URL", 2048);
        try {
            var uri = URI.create(url);
            var scheme = uri.getScheme();
            if (scheme == null || uri.getHost() == null || uri.getUserInfo() != null
                    || !(scheme.equalsIgnoreCase("http") || scheme.equalsIgnoreCase("https"))) {
                throw new BadRequestException("Offer URL must be a valid HTTP or HTTPS address");
            }
            return uri.toString();
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Offer URL must be a valid HTTP or HTTPS address");
        }
    }

    private BigDecimal validPrice(BigDecimal value) {
        if (value == null || value.signum() < 0 || value.compareTo(MAX_PRICE) > 0) {
            throw new BadRequestException("Price must be between 0 and " + MAX_PRICE);
        }
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    private String required(String value, String label, int maxLength) {
        var cleaned = optional(value, maxLength);
        if (cleaned == null) throw new BadRequestException(label + " is required");
        return cleaned;
    }

    private String optional(String value, int maxLength) {
        if (value == null || value.trim().isEmpty()) return null;
        var cleaned = value.trim();
        if (cleaned.length() > maxLength) throw new BadRequestException("Value cannot exceed " + maxLength + " characters");
        return cleaned;
    }

    private View view(ProductExternalOffer offer) {
        return new View(offer.getId(), offer.getProductId(), offer.getStoreName(), offer.getUrl(),
                offer.getPrice(), offer.getNote(), offer.isActive(), offer.getUpdatedAt());
    }
}
