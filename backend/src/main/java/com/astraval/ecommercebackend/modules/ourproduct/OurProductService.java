package com.astraval.ecommercebackend.modules.ourproduct;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.common.exception.ResourceNotFoundException;
import com.astraval.ecommercebackend.common.util.SecurityUtil;
import com.astraval.ecommercebackend.modules.innovation.InnovationContent;
import com.astraval.ecommercebackend.modules.product.Product;
import com.astraval.ecommercebackend.modules.product.ProductRepository;
import com.astraval.ecommercebackend.modules.product.review.ProductReviewService;
import com.astraval.ecommercebackend.modules.product.review.dto.ProductReviewSummary;
import com.astraval.ecommercebackend.modules.upload.UploadRepository;
import com.astraval.ecommercebackend.modules.upload.UploadService;
import com.astraval.ecommercebackend.modules.upload.UploadType;
import com.astraval.ecommercebackend.modules.upload.dto.UploadResponse;

@Service
@Transactional(readOnly = true)
public class OurProductService {
    static final int MAX_GALLERY_IMAGES = 15;

    private final OurProductRepository ourProducts;
    private final ProductRepository products;
    private final UploadRepository uploads;
    private final UploadService uploadService;
    private final ProductReviewService reviews;
    private final SecurityUtil security;

    public OurProductService(OurProductRepository ourProducts, ProductRepository products, UploadRepository uploads,
            UploadService uploadService, ProductReviewService reviews, SecurityUtil security) {
        this.ourProducts = ourProducts;
        this.products = products;
        this.uploads = uploads;
        this.uploadService = uploadService;
        this.reviews = reviews;
        this.security = security;
    }

    public record Input(Long productId, String developedBy, String about, String mainImageId,
            List<String> galleryImageIds, String youtubeUrl, OurProduct.VideoOrientation videoOrientation,
            Integer displayOrder, Boolean published) {}

    public record StatusInput(Boolean published) {}

    // ---- public ----

    public List<Map<String, Object>> list(Integer limit) {
        int max = limit == null ? 48 : Math.max(1, Math.min(limit, 48));
        return ourProducts.findPublic().stream()
                .sorted(displayOrder())
                .limit(max)
                .map(this::view)
                .toList();
    }

    public Map<String, Object> detail(Long productId) {
        return view(ourProducts.findPublicByProductId(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found")));
    }

    // ---- admin ----

    public List<Map<String, Object>> adminList() {
        return ourProducts.findAdmin().stream().map(this::view).toList();
    }

    public Map<String, Object> admin(Long id) {
        return view(get(id));
    }

    @Transactional
    public Map<String, Object> save(Long id, Input input) {
        if (input == null || input.productId() == null) throw new BadRequestException("Select a product");
        OurProduct item = id == null ? new OurProduct() : get(id);
        if (ourProducts.existsByProductProductIdAndIdNot(input.productId(), id == null ? -1L : id)) {
            throw new BadRequestException("This product is already listed in Our Products");
        }
        Product product = products.findById(input.productId())
                .orElseThrow(() -> new BadRequestException("Product does not exist"));

        String developedBy = clean(input.developedBy(), 300, "Developed by");
        String about = clean(input.about(), 10000, "About this product");
        String youtubeUrl = trimToNull(input.youtubeUrl());
        if (youtubeUrl != null) InnovationContent.safeUrl(youtubeUrl, true);
        if (input.displayOrder() != null && (input.displayOrder() < 0 || input.displayOrder() > 9999)) {
            throw new BadRequestException("Display order must be between 0 and 9999");
        }

        List<String> gallery = input.galleryImageIds() == null ? List.of()
                : new ArrayList<>(new LinkedHashSet<>(input.galleryImageIds().stream()
                        .map(OurProductService::trimToNull).filter(v -> v != null).toList()));
        if (gallery.size() > MAX_GALLERY_IMAGES) {
            throw new BadRequestException("Use at most " + MAX_GALLERY_IMAGES + " slider images");
        }
        String mainImageId = trimToNull(input.mainImageId());
        Set<String> imageIds = new LinkedHashSet<>(gallery);
        if (mainImageId != null) imageIds.add(mainImageId);
        validateImages(product.getProductId(), imageIds);

        boolean published = Boolean.TRUE.equals(input.published());
        if (published) validatePublishable(product, developedBy, about, imageIds);

        item.setProduct(product);
        item.setDevelopedBy(developedBy);
        item.setAbout(about);
        item.setMainImageId(mainImageId);
        item.setGalleryImageIds(gallery.isEmpty() ? null : String.join(",", gallery));
        item.setYoutubeUrl(youtubeUrl);
        item.setVideoOrientation(input.videoOrientation() == null
                ? OurProduct.VideoOrientation.HORIZONTAL : input.videoOrientation());
        item.setDisplayOrder(input.displayOrder());
        item.setPublished(published);
        item.setUpdatedBy(security.getCurrentSub());
        return view(ourProducts.saveAndFlush(item));
    }

    @Transactional
    public Map<String, Object> setStatus(Long id, StatusInput input) {
        OurProduct item = get(id);
        boolean published = input != null && Boolean.TRUE.equals(input.published());
        if (published) {
            Set<String> imageIds = new LinkedHashSet<>(gallery(item));
            if (item.getMainImageId() != null) imageIds.add(item.getMainImageId());
            validatePublishable(item.getProduct(), item.getDevelopedBy(), item.getAbout(), imageIds);
        }
        item.setPublished(published);
        item.setUpdatedBy(security.getCurrentSub());
        return view(ourProducts.saveAndFlush(item));
    }

    @Transactional
    public void delete(Long id) {
        ourProducts.delete(get(id));
    }

    // ---- helpers ----

    private OurProduct get(Long id) {
        return ourProducts.findById(id).orElseThrow(() -> new ResourceNotFoundException("Our product not found"));
    }

    private void validateImages(Long productId, Set<String> imageIds) {
        if (imageIds.isEmpty()) return;
        var found = uploads.findAllById(imageIds);
        for (String id : imageIds) {
            boolean valid = found.stream().anyMatch(u -> u.getUploadId().equals(id)
                    && Boolean.TRUE.equals(u.getIsActive())
                    && UploadType.PRODUCT_IMAGE.name().equals(u.getUploadType())
                    && String.valueOf(productId).equals(u.getRelatedId()));
            if (!valid) throw new BadRequestException("Select images that belong to this product");
        }
    }

    private void validatePublishable(Product product, String developedBy, String about, Set<String> imageIds) {
        if (!Boolean.TRUE.equals(product.getIsActive()) || product.getPrice() == null || product.getPrice().signum() <= 0) {
            throw new BadRequestException("Publishing needs an active product with a positive price");
        }
        if (developedBy == null) throw new BadRequestException("Developed by is required to publish");
        if (about == null) throw new BadRequestException("About this product is required to publish");
        if (imageIds.isEmpty() && product.getMainImageUploadId() == null) {
            throw new BadRequestException("Add at least one photo to publish");
        }
    }

    private Comparator<OurProduct> displayOrder() {
        return Comparator.<OurProduct, Integer>comparing(o -> o.getDisplayOrder() == null ? Integer.MAX_VALUE : o.getDisplayOrder())
                .thenComparing(OurProduct::getId);
    }

    private static List<String> gallery(OurProduct item) {
        String ids = item.getGalleryImageIds();
        return ids == null || ids.isBlank() ? List.of() : Arrays.asList(ids.split(","));
    }

    static List<String> developers(String developedBy) {
        if (developedBy == null) return List.of();
        return Arrays.stream(developedBy.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }

    private Map<String, Object> view(OurProduct item) {
        Product p = item.getProduct();
        List<String> galleryIds = gallery(item);
        String mainId = item.getMainImageId() != null ? item.getMainImageId()
                : p.getMainImageUploadId() != null ? p.getMainImageUploadId()
                : galleryIds.isEmpty() ? null : galleryIds.get(0);

        List<String> lookup = new ArrayList<>(galleryIds);
        if (mainId != null) lookup.add(mainId);
        Map<String, UploadResponse> images = uploadService.getUploadResponses(lookup);
        ProductReviewSummary summary = reviews.getSummaries(List.of(p.getProductId()))
                .getOrDefault(p.getProductId(), new ProductReviewSummary(0.0, 0L, 0L));

        Map<String, Object> product = new LinkedHashMap<>();
        product.put("productId", p.getProductId());
        product.put("name", p.getName());
        product.put("description", p.getDescription());
        product.put("price", p.getPrice());
        product.put("maxPrice", p.getMaxPrice());
        product.put("gstPercentage", p.getGstPercentage());
        product.put("stockQuantity", p.getStockQuantity());
        product.put("isActive", p.getIsActive());
        product.put("averageRating", summary.averageRating());
        product.put("reviewCount", summary.reviewCount());
        product.put("purchaserCount", summary.purchaserCount());
        product.put("categoryId", p.getCategory() == null ? null : p.getCategory().getCategoryId());
        product.put("categoryName", p.getCategory() == null ? null : p.getCategory().getCategoryName());
        product.put("categoryImageUrl", p.getCategory() == null ? null : p.getCategory().getCategoryImageUrl());

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", item.getId());
        result.put("productId", p.getProductId());
        result.put("developedBy", item.getDevelopedBy());
        result.put("developers", developers(item.getDevelopedBy()));
        result.put("about", item.getAbout());
        result.put("mainImageId", item.getMainImageId());
        result.put("mainImage", image(images.get(mainId)));
        result.put("galleryImageIds", galleryIds);
        result.put("gallery", galleryIds.stream().map(images::get).filter(u -> u != null).map(this::image).toList());
        result.put("youtubeUrl", item.getYoutubeUrl());
        result.put("videoOrientation", item.getVideoOrientation() == null
                ? OurProduct.VideoOrientation.HORIZONTAL : item.getVideoOrientation());
        result.put("displayOrder", item.getDisplayOrder());
        result.put("published", item.isPublished());
        result.put("updatedAt", item.getUpdatedAt());
        result.put("product", product);
        return result;
    }

    private Map<String, Object> image(UploadResponse u) {
        if (u == null) return null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("uploadId", u.uploadId());
        m.put("thumbnailUrl", u.thumbnailUrl());
        m.put("mediumUrl", u.mediumUrl());
        m.put("largeUrl", u.largeUrl());
        m.put("processingStatus", u.processingStatus());
        m.put("width", u.originalWidth());
        m.put("height", u.originalHeight());
        return m;
    }

    private static String clean(String value, int max, String label) {
        String v = trimToNull(value);
        if (v != null && (v.length() > max || v.contains("<") || v.contains(">"))) {
            throw new BadRequestException(label + " is too long or contains HTML");
        }
        return v;
    }

    private static String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
