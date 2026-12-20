package com.astraval.ecommercebackend.modules.ourproduct;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.common.exception.ResourceNotFoundException;
import com.astraval.ecommercebackend.common.util.SecurityUtil;
import com.astraval.ecommercebackend.modules.backoffice.company.CompanyService;
import com.astraval.ecommercebackend.modules.backoffice.customer.CustomerPriceHistory;
import com.astraval.ecommercebackend.modules.backoffice.customer.CustomerPriceHistoryRepository;
import com.astraval.ecommercebackend.modules.backoffice.inventory.InventoryService;
import com.astraval.ecommercebackend.modules.category.Category;
import com.astraval.ecommercebackend.modules.category.CategoryRepository;
import com.astraval.ecommercebackend.modules.innovation.InnovationContent;
import com.astraval.ecommercebackend.modules.product.Product;
import com.astraval.ecommercebackend.modules.product.ProductRepository;
import com.astraval.ecommercebackend.modules.product.review.ProductReviewService;
import com.astraval.ecommercebackend.modules.product.review.dto.ProductReviewSummary;
import com.astraval.ecommercebackend.modules.upload.UploadRepository;
import com.astraval.ecommercebackend.modules.upload.UploadService;
import com.astraval.ecommercebackend.modules.upload.UploadType;
import com.astraval.ecommercebackend.modules.upload.dto.UploadResponse;

/**
 * In-house products with options (Color, Size, ...). Every option combination is an {@link OurProductVariant}
 * backed by its own {@link Product}, so cart, checkout, invoices, reviews and FIFO finance work per variant.
 * There is no vendor: the manufacturing cost (all-in, including packing) is the variant's purchase cost, and
 * stock added here is booked as a PRODUCTION batch at that cost.
 */
@Service
@Transactional(readOnly = true)
public class OurProductService {
    static final int MAX_GALLERY_IMAGES = 15;
    static final int MAX_OPTIONS = 3;
    static final int MAX_VARIANTS = 50;
    static final int MAX_VARIANT_IMAGES = 10;
    static final int MAX_STORY_BLOCKS = 12;
    static final String DEFAULT_STORY_TITLE = "From the makers";
    private static final Set<String> STORY_LAYOUTS = Set.of("IMAGE_LEFT", "IMAGE_RIGHT", "FULL");
    private static final Set<String> STORY_THEMES = Set.of("LIGHT", "DARK");
    private static final com.fasterxml.jackson.databind.ObjectMapper JSON = new com.fasterxml.jackson.databind.ObjectMapper();
    static final int MAX_NAME = 115;
    static final int MAX_OPTION_NAME = 30;
    static final int MAX_OPTION_VALUE = 25;
    private static final Pattern HSN = Pattern.compile("[0-9]{4}|[0-9]{6}|[0-9]{8}");
    private static final BigDecimal MAX_PRICE = new BigDecimal("99999999.99");

    private final OurProductRepository ourProducts;
    private final OurProductVariantRepository variants;
    private final ProductRepository products;
    private final CategoryRepository categories;
    private final UploadRepository uploads;
    private final UploadService uploadService;
    private final ProductReviewService reviews;
    private final InventoryService inventory;
    private final CompanyService company;
    private final CustomerPriceHistoryRepository priceHistory;
    private final SecurityUtil security;

    public OurProductService(OurProductRepository ourProducts, OurProductVariantRepository variants,
            ProductRepository products, CategoryRepository categories, UploadRepository uploads,
            UploadService uploadService, ProductReviewService reviews, InventoryService inventory,
            CompanyService company, CustomerPriceHistoryRepository priceHistory, SecurityUtil security) {
        this.ourProducts = ourProducts;
        this.variants = variants;
        this.products = products;
        this.categories = categories;
        this.uploads = uploads;
        this.uploadService = uploadService;
        this.reviews = reviews;
        this.inventory = inventory;
        this.company = company;
        this.priceHistory = priceHistory;
        this.security = security;
    }

    /**
     * One variant row. {@code id} (or, for a product saved before variants existed, {@code productId}) identifies
     * an existing variant; leave both empty to create one. {@code expectedStockQuantity} must be the stock the
     * editor loaded whenever {@code stockQuantity} changes, so concurrent sales are never overwritten.
     */
    public record VariantInput(Long id, Long productId, List<String> values, BigDecimal price, BigDecimal maxPrice,
            BigDecimal manufacturingCost, Integer stockQuantity, Integer expectedStockQuantity, List<String> imageIds,
            Boolean active) {}

    public record Input(String name, Integer categoryId, BigDecimal gstPercentage, String hsnCode,
            BigDecimal weightKg, BigDecimal widthCm, BigDecimal heightCm,
            List<String> optionNames, List<VariantInput> variants,
            String developedBy, String about, String mainImageId, List<String> galleryImageIds, String youtubeUrl,
            OurProduct.VideoOrientation videoOrientation, Integer displayOrder, Boolean published,
            String storyTitle, List<StoryBlock> storyBlocks, Boolean comingSoon, Boolean showPriceWhenComingSoon) {}

    /**
     * A banner in the section after "About this product": a photo with a heading and text beside it
     * (IMAGE_LEFT, IMAGE_RIGHT) or a full-width photo with an optional caption (FULL), on a LIGHT or DARK panel.
     */
    public record StoryBlock(String imageId, String title, String text, String layout, String theme) {}

    public record StatusInput(Boolean published) {}

    // ---- public ----

    public List<Map<String, Object>> list(Integer limit) {
        int max = limit == null ? 48 : Math.max(1, Math.min(limit, 48));
        return publicViews(max);
    }

    /** Every published page with something on sale (same views as the store), for the sitemap and shopping feed. */
    public List<Map<String, Object>> publicPages() {
        return publicViews(Long.MAX_VALUE);
    }

    private List<Map<String, Object>> publicViews(long max) {
        List<OurProduct> items = ourProducts.findPublic();
        Map<Long, List<OurProductVariant>> byItem = variantsOf(items);
        List<OurProduct> visible = items.stream()
                .filter(o -> byItem.get(o.getId()).stream().anyMatch(OurProductService::sellable))
                .sorted(displayOrder())
                .limit(max)
                .toList();
        return views(visible, byItem, false);
    }

    /** Accepts the product id of any variant, so catalog links and carts lead to the right page. */
    public Map<String, Object> detail(Long productId) {
        return publicPage(productId).orElseThrow(() -> new ResourceNotFoundException("Product not found"));
    }

    /** The public page a product id (of any variant) belongs to; empty when it has none or the page is not live. */
    public Optional<Map<String, Object>> publicPage(Long productId) {
        Optional<OurProduct> found = variants.findByProductId(productId).map(OurProductVariant::getOurProduct)
                .or(() -> ourProducts.findByAnchorProductId(productId));
        if (found.isEmpty()) return Optional.empty();
        OurProduct item = found.get();
        Map<Long, List<OurProductVariant>> byItem = variantsOf(List.of(item));
        if (!item.isPublished() || byItem.get(item.getId()).stream().noneMatch(OurProductService::sellable)) {
            return Optional.empty();
        }
        return Optional.of(views(List.of(item), byItem, false).get(0));
    }

    // ---- admin ----

    public List<Map<String, Object>> adminList() {
        List<OurProduct> items = ourProducts.findAdmin();
        return views(items, variantsOf(items), true);
    }

    public Map<String, Object> admin(Long id) {
        OurProduct item = get(id);
        return views(List.of(item), variantsOf(List.of(item)), true).get(0);
    }

    @Transactional
    public Map<String, Object> save(Long id, Input input) {
        if (input == null) throw new BadRequestException("Product details are required");
        Long actor = actor();

        // Shared product details, written onto every variant.
        String name = required(clean(input.name(), MAX_NAME, "Product name"), "Product name");
        if (input.categoryId() == null) throw new BadRequestException("Select a category");
        Category category = categories.findById(input.categoryId())
                .orElseThrow(() -> new BadRequestException("Category does not exist"));
        BigDecimal gst = input.gstPercentage();
        if (gst == null || gst.signum() < 0 || gst.compareTo(BigDecimal.valueOf(100)) > 0 || gst.scale() > 2) {
            throw new BadRequestException("GST must be between 0 and 100 with at most 2 decimals");
        }
        String hsn = trimToNull(input.hsnCode());
        if (hsn == null || !HSN.matcher(hsn).matches()) throw new BadRequestException("HSN must contain 4, 6 or 8 digits");
        BigDecimal weight = measure(input.weightKg(), 3, "Weight");
        BigDecimal width = measure(input.widthCm(), 2, "Width");
        BigDecimal height = measure(input.heightCm(), 2, "Height");
        List<String> optionNames = optionNames(input.optionNames());
        List<VariantInput> rows = variantRows(input.variants(), optionNames.size());

        // Showcase details.
        String developedBy = clean(input.developedBy(), 300, "Developed by");
        String about = clean(input.about(), 10000, "About this product");
        String youtubeUrl = trimToNull(input.youtubeUrl());
        if (youtubeUrl != null) InnovationContent.safeUrl(youtubeUrl, true);
        if (input.displayOrder() != null && (input.displayOrder() < 0 || input.displayOrder() > 9999)) {
            throw new BadRequestException("Display order must be between 0 and 9999");
        }
        List<String> gallery = input.galleryImageIds() == null ? List.of()
                : new ArrayList<>(new LinkedHashSet<>(input.galleryImageIds().stream()
                        .map(OurProductService::trimToNull).filter(Objects::nonNull).toList()));
        if (gallery.size() > MAX_GALLERY_IMAGES) {
            throw new BadRequestException("Use at most " + MAX_GALLERY_IMAGES + " slider images");
        }
        String mainImageId = trimToNull(input.mainImageId());
        Set<String> imageIds = new LinkedHashSet<>(gallery);
        if (mainImageId != null) imageIds.add(mainImageId);
        Map<VariantInput, List<String>> variantImages = new java.util.IdentityHashMap<>();
        for (VariantInput r : rows) {
            List<String> ids = r.imageIds() == null ? List.of() : new ArrayList<>(new LinkedHashSet<>(r.imageIds().stream()
                    .map(OurProductService::trimToNull).filter(Objects::nonNull).toList()));
            if (ids.size() > MAX_VARIANT_IMAGES) {
                throw new BadRequestException("Use at most " + MAX_VARIANT_IMAGES + " photos per variant");
            }
            variantImages.put(r, ids);
            imageIds.addAll(ids);
        }

        String storyTitle = clean(input.storyTitle(), 80, "Section heading");
        List<StoryBlock> story = storyBlocks(input.storyBlocks());
        story.forEach(b -> { if (b.imageId() != null) imageIds.add(b.imageId()); });

        OurProduct item = id == null ? new OurProduct() : get(id);
        if (item.getId() == null && !imageIds.isEmpty()) {
            throw new BadRequestException("Save the product first, then add photos");
        }
        if (item.getId() != null) validateImages(item.getProduct().getProductId(), imageIds);

        // Match the submitted rows to stored variants.
        List<OurProductVariant> existing = item.getId() == null ? new ArrayList<>() : ensureVariants(item);
        Map<Long, OurProductVariant> byId = new HashMap<>();
        Map<Long, OurProductVariant> byProduct = new HashMap<>();
        existing.forEach(v -> { byId.put(v.getId(), v); byProduct.put(v.getProduct().getProductId(), v); });
        Set<OurProductVariant> kept = new HashSet<>();
        List<OurProductVariant> ordered = new ArrayList<>();
        for (VariantInput row : rows) {
            OurProductVariant variant = null;
            if (row.id() != null) {
                variant = byId.get(row.id());
                if (variant == null) throw new BadRequestException("A variant does not belong to this product; reload and try again");
            } else if (row.productId() != null) {
                variant = byProduct.get(row.productId());
                if (variant == null) throw new BadRequestException("A variant does not belong to this product; reload and try again");
            }
            if (variant != null && !kept.add(variant)) throw new BadRequestException("A variant is listed twice");
            ordered.add(variant);
        }
        if (item.getProduct() != null) {
            Long anchorId = item.getProduct().getProductId();
            boolean anchorKept = kept.stream().anyMatch(v -> v.getProduct().getProductId().equals(anchorId));
            if (!anchorKept) {
                throw new BadRequestException("The first (default) variant holds the photos and cannot be removed; switch it off instead");
            }
        }

        boolean published = Boolean.TRUE.equals(input.published());
        if (published) {
            if (developedBy == null) throw new BadRequestException("Developed by is required to publish");
            if (about == null) throw new BadRequestException("About this product is required to publish");
            if (rows.stream().noneMatch(r -> !Boolean.FALSE.equals(r.active()))) {
                throw new BadRequestException("Switch on at least one variant to publish");
            }
            if (imageIds.isEmpty()) throw new BadRequestException("Add at least one photo to publish");
        }

        // Write every variant's product: details, price, manufacturing cost and stock.
        List<OurProductVariant> saved = new ArrayList<>();
        for (int i = 0; i < rows.size(); i++) {
            VariantInput row = rows.get(i);
            OurProductVariant variant = ordered.get(i);
            boolean created = variant == null;
            Product product;
            if (created) {
                variant = new OurProductVariant();
                variant.setOwnsProduct(true);
                product = new Product();
                product.setStockQuantity(0);
                product.setBaseUnit("PCS");
                product.setCreatedBy(actor);
                product.setCreatedDt(LocalDateTime.now());
            } else {
                product = products.findForStockUpdate(variant.getProduct().getProductId())
                        .orElseThrow(() -> new ResourceNotFoundException("Variant product not found"));
            }
            List<String> values = row.values().stream().map(String::trim).toList();
            BigDecimal oldPrice = product.getPrice();
            product.setName(values.isEmpty() ? name : name + " (" + String.join(" / ", values) + ")");
            if (about != null || product.getDescription() == null) product.setDescription(about != null ? about : name);
            product.setCategory(category);
            product.setGstPercentage(gst);
            product.setHsnCode(hsn);
            product.setWeightKg(weight);
            product.setWidthCm(width);
            product.setHeightCm(height);
            product.setPrice(row.price());
            product.setMaxPrice(row.maxPrice() == null ? row.price() : row.maxPrice());
            product.setIsActive(!Boolean.FALSE.equals(row.active()));
            List<String> ownImages = variantImages.get(row);
            String productImage = !ownImages.isEmpty() ? ownImages.get(0) : mainImageId;
            if (productImage != null || created || variant.isOwnsProduct()) product.setMainImageUploadId(productImage);
            product.setModifiedBy(actor);

            BigDecimal cost = row.manufacturingCost().setScale(4, RoundingMode.HALF_UP);
            BigDecimal currentCost = manufacturingCost(product);
            if (currentCost == null || currentCost.compareTo(cost) != 0) {
                product.setPurchaseCost(cost);
                product.setLatestPurchaseCost(cost);
                if (product.getAveragePurchaseCost() == null || created) product.setAveragePurchaseCost(cost);
            }
            if (created) product.setCatalogHidden(true);
            product = products.save(product);

            int current = product.getStockQuantity() == null ? 0 : product.getStockQuantity();
            int target = row.stockQuantity();
            if (target != current) {
                if (!created && !Objects.equals(row.expectedStockQuantity(), current)) {
                    throw new BadRequestException("Stock of " + product.getName() + " changed to " + current
                            + " (for example, by a sale). Reload before adjusting stock.");
                }
                String key = "OUR_PRODUCT:" + UUID.randomUUID();
                if (target > current) inventory.produce(product, target - current, cost, key, actor);
                else inventory.apply(product, target - current, "CATALOG_ADJUSTMENT", key, actor);
            }

            BigDecimal floor = company.cost(product);
            if (floor != null && row.price().compareTo(floor) <= 0) {
                throw new BadRequestException("Selling price of " + product.getName() + " must be above its cost of ₹"
                        + floor.setScale(2, RoundingMode.HALF_UP).toPlainString());
            }
            if (!created && oldPrice != null && oldPrice.compareTo(row.price()) != 0) {
                CustomerPriceHistory history = new CustomerPriceHistory();
                history.setProductId(product.getProductId());
                history.setOldPrice(oldPrice);
                history.setNewPrice(row.price());
                history.setChangedBy(actor);
                priceHistory.save(history);
            }

            variant.setProduct(product);
            variant.setOption1(values.size() > 0 ? values.get(0) : null);
            variant.setOption2(values.size() > 1 ? values.get(1) : null);
            variant.setOption3(values.size() > 2 ? values.get(2) : null);
            variant.setImageIds(ownImages.isEmpty() ? null : String.join(",", ownImages));
            variant.setPosition(i);
            saved.add(variant);
        }

        if (item.getProduct() == null) item.setProduct(saved.get(0).getProduct());
        item.setName(name);
        item.setOptionNames(optionNames.isEmpty() ? null : String.join("|", optionNames));
        item.setDevelopedBy(developedBy);
        item.setAbout(about);
        item.setMainImageId(mainImageId);
        item.setGalleryImageIds(gallery.isEmpty() ? null : String.join(",", gallery));
        item.setStoryTitle(storyTitle);
        item.setStoryBlocks(story.isEmpty() ? null : writeStory(story));
        item.setYoutubeUrl(youtubeUrl);
        item.setVideoOrientation(input.videoOrientation() == null
                ? OurProduct.VideoOrientation.HORIZONTAL : input.videoOrientation());
        item.setDisplayOrder(input.displayOrder());
        item.setPublished(published);
        item.setComingSoon(Boolean.TRUE.equals(input.comingSoon()));
        item.setShowPriceWhenComingSoon(Boolean.TRUE.equals(input.showPriceWhenComingSoon()));
        item.setUpdatedBy(security.getCurrentSub());
        item = ourProducts.saveAndFlush(item);

        for (OurProductVariant removed : existing) {
            if (!kept.contains(removed)) {
                release(removed);
                variants.delete(removed);
            }
        }
        variants.flush();
        for (OurProductVariant variant : saved) variant.setOurProduct(item);
        saved = variants.saveAllAndFlush(saved);
        applyCatalogVisibility(item, saved);
        return views(List.of(item), Map.of(item.getId(), saved), true).get(0);
    }

    @Transactional
    public Map<String, Object> setStatus(Long id, StatusInput input) {
        OurProduct item = get(id);
        List<OurProductVariant> list = ensureVariants(item);
        boolean published = input != null && Boolean.TRUE.equals(input.published());
        if (published) {
            if (item.getDevelopedBy() == null) throw new BadRequestException("Developed by is required to publish");
            if (item.getAbout() == null) throw new BadRequestException("About this product is required to publish");
            if (list.stream().noneMatch(OurProductService::sellable)) {
                throw new BadRequestException("Publishing needs at least one active variant with a positive price");
            }
            boolean hasPhoto = item.getMainImageId() != null || !gallery(item).isEmpty()
                    || list.stream().anyMatch(v -> !v.imageIdList().isEmpty())
                    || item.getProduct().getMainImageUploadId() != null;
            if (!hasPhoto) throw new BadRequestException("Add at least one photo to publish");
        }
        item.setPublished(published);
        item.setUpdatedBy(security.getCurrentSub());
        item = ourProducts.saveAndFlush(item);
        applyCatalogVisibility(item, list);
        return views(List.of(item), Map.of(item.getId(), list), true).get(0);
    }

    /** Removes the page. Products it created are switched off (orders keep referring to them); linked ones return to the catalog. */
    @Transactional
    public void delete(Long id) {
        OurProduct item = get(id);
        List<OurProductVariant> list = ensureVariants(item);
        list.forEach(this::release);
        variants.deleteAll(list);
        variants.flush();
        ourProducts.delete(item);
    }

    // ---- helpers ----

    private OurProduct get(Long id) {
        return ourProducts.findWithProduct(id).orElseThrow(() -> new ResourceNotFoundException("Our product not found"));
    }

    private Long actor() {
        try {
            return Long.valueOf(security.getCurrentSub());
        } catch (RuntimeException ex) {
            return null;
        }
    }

    /** Pages saved before options existed have no variant rows: their linked product becomes the only variant. */
    private List<OurProductVariant> ensureVariants(OurProduct item) {
        List<OurProductVariant> list = variants.findByOurProductIds(List.of(item.getId()));
        if (!list.isEmpty()) return new ArrayList<>(list);
        OurProductVariant legacy = new OurProductVariant();
        legacy.setOurProduct(item);
        legacy.setProduct(item.getProduct());
        legacy.setPosition(0);
        legacy.setOwnsProduct(false);
        return new ArrayList<>(List.of(variants.saveAndFlush(legacy)));
    }

    private Map<Long, List<OurProductVariant>> variantsOf(Collection<OurProduct> items) {
        Map<Long, List<OurProductVariant>> result = new HashMap<>();
        if (items.isEmpty()) return result;
        for (OurProductVariant v : variants.findByOurProductIds(items.stream().map(OurProduct::getId).toList())) {
            result.computeIfAbsent(v.getOurProduct().getId(), k -> new ArrayList<>()).add(v);
        }
        for (OurProduct item : items) {
            result.computeIfAbsent(item.getId(), k -> {
                // Read-only stand-in for a page saved before options existed.
                OurProductVariant legacy = new OurProductVariant();
                legacy.setProduct(item.getProduct());
                return List.of(legacy);
            });
        }
        return result;
    }

    private void release(OurProductVariant variant) {
        Product product = variant.getProduct();
        if (variant.isOwnsProduct()) {
            product.setIsActive(false);
            product.setCatalogHidden(true);
        } else {
            product.setCatalogHidden(null);
        }
        products.save(product);
    }

    /**
     * A published page lists exactly one variant in the catalog and search (the first one that is switched on);
     * the others are reachable through the page. Unpublished pages keep products they created out of the catalog.
     */
    private void applyCatalogVisibility(OurProduct item, List<OurProductVariant> list) {
        boolean soon = isComingSoon(item);
        OurProductVariant listed = item.isPublished() && !soon
                ? list.stream().filter(OurProductService::sellable).findFirst().orElse(null) : null;
        for (OurProductVariant v : list) {
            Product p = v.getProduct();
            // Coming-soon products stay out of the catalog and search; their page is the only way to see them.
            Boolean hidden = soon ? Boolean.TRUE
                    : v == listed ? null : (item.isPublished() || v.isOwnsProduct() ? Boolean.TRUE : null);
            Boolean comingSoon = soon ? Boolean.TRUE : null;
            if (!Objects.equals(p.getCatalogHidden(), hidden) || !Objects.equals(p.getComingSoon(), comingSoon)) {
                p.setCatalogHidden(hidden);
                p.setComingSoon(comingSoon);
                products.save(p);
            }
        }
    }

    static boolean isComingSoon(OurProduct item) {
        return Boolean.TRUE.equals(item.getComingSoon());
    }

    private static boolean sellable(OurProductVariant v) {
        Product p = v.getProduct();
        return Boolean.TRUE.equals(p.getIsActive()) && p.getPrice() != null && p.getPrice().signum() > 0;
    }

    static BigDecimal manufacturingCost(Product p) {
        return p.getLatestPurchaseCost() != null ? p.getLatestPurchaseCost() : p.getPurchaseCost();
    }

    private static List<String> optionNames(List<String> input) {
        List<String> names = input == null ? List.of() : input.stream().map(OurProductService::trimToNull)
                .filter(Objects::nonNull).toList();
        if (names.size() > MAX_OPTIONS) throw new BadRequestException("Use at most " + MAX_OPTIONS + " options");
        Set<String> seen = new HashSet<>();
        for (String n : names) {
            clean(n, MAX_OPTION_NAME, "Option name");
            if (n.contains("|")) throw new BadRequestException("Option names cannot contain |");
            if (!seen.add(n.toLowerCase(Locale.ROOT))) throw new BadRequestException("Option \"" + n + "\" is listed twice");
        }
        return names;
    }

    private static List<VariantInput> variantRows(List<VariantInput> input, int optionCount) {
        if (input == null || input.isEmpty()) throw new BadRequestException("Add at least one variant");
        if (input.size() > MAX_VARIANTS) throw new BadRequestException("Use at most " + MAX_VARIANTS + " variants");
        if (optionCount == 0 && input.size() != 1) {
            throw new BadRequestException("Add an option (such as Color) to sell more than one variant");
        }
        Set<String> combinations = new HashSet<>();
        for (VariantInput row : input) {
            if (row == null) throw new BadRequestException("A variant is empty");
            List<String> values = row.values() == null ? List.of() : row.values();
            if (values.size() != optionCount) throw new BadRequestException("Every variant needs a value for each option");
            for (String value : values) {
                String v = trimToNull(value);
                if (v == null) throw new BadRequestException("Every variant needs a value for each option");
                clean(v, MAX_OPTION_VALUE, "Option value");
            }
            String key = String.join("\u0000", values.stream().map(v -> v.trim().toLowerCase(Locale.ROOT)).toList());
            if (!combinations.add(key)) {
                throw new BadRequestException("Variant " + String.join(" / ", values) + " is listed twice");
            }
            String label = values.isEmpty() ? "the product" : String.join(" / ", values.stream().map(String::trim).toList());
            if (row.price() == null || row.price().signum() <= 0 || row.price().scale() > 2 || row.price().compareTo(MAX_PRICE) > 0) {
                throw new BadRequestException("Enter a selling price for " + label);
            }
            if (row.maxPrice() != null && (row.maxPrice().compareTo(row.price()) < 0 || row.maxPrice().scale() > 2
                    || row.maxPrice().compareTo(MAX_PRICE) > 0)) {
                throw new BadRequestException("MRP of " + label + " must be at least its selling price");
            }
            if (row.manufacturingCost() == null || row.manufacturingCost().signum() < 0 || row.manufacturingCost().scale() > 4) {
                throw new BadRequestException("Enter the manufacturing cost for " + label);
            }
            if (row.price().compareTo(row.manufacturingCost()) <= 0) {
                throw new BadRequestException("Selling price of " + label + " must be above its manufacturing cost");
            }
            if (row.stockQuantity() == null || row.stockQuantity() < 0) {
                throw new BadRequestException("Enter the stock for " + label);
            }
        }
        return input;
    }

    private static List<StoryBlock> storyBlocks(List<StoryBlock> input) {
        if (input == null) return List.of();
        List<StoryBlock> result = new ArrayList<>();
        for (StoryBlock block : input) {
            if (block == null) continue;
            String imageId = trimToNull(block.imageId());
            String title = clean(block.title(), 120, "Section block heading");
            String text = clean(block.text(), 1000, "Section block text");
            if (imageId == null && title == null && text == null) continue;
            String layout = block.layout() == null ? "IMAGE_LEFT" : block.layout();
            String theme = block.theme() == null ? "LIGHT" : block.theme();
            if (!STORY_LAYOUTS.contains(layout) || !STORY_THEMES.contains(theme)) {
                throw new BadRequestException("Unknown section block layout or colour");
            }
            if (imageId == null && !"FULL".equals(layout) && title == null) {
                throw new BadRequestException("A section block without a photo needs a heading");
            }
            result.add(new StoryBlock(imageId, title, text, layout, theme));
        }
        if (result.size() > MAX_STORY_BLOCKS) throw new BadRequestException("Use at most " + MAX_STORY_BLOCKS + " section blocks");
        return result;
    }

    private static String writeStory(List<StoryBlock> blocks) {
        try {
            return JSON.writeValueAsString(blocks);
        } catch (com.fasterxml.jackson.core.JsonProcessingException ex) {
            throw new IllegalStateException(ex);
        }
    }

    static List<StoryBlock> readStory(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return List.of(JSON.readValue(json, StoryBlock[].class));
        } catch (com.fasterxml.jackson.core.JsonProcessingException ex) {
            return List.of();
        }
    }

    private static BigDecimal measure(BigDecimal value, int scale, String label) {
        if (value == null) return BigDecimal.ZERO;
        if (value.signum() < 0 || value.scale() > scale || value.compareTo(new BigDecimal("99999999")) > 0) {
            throw new BadRequestException(label + " must be a non-negative number");
        }
        return value;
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

    static List<String> values(OurProductVariant v, int count) {
        List<String> result = new ArrayList<>();
        String[] all = {v.getOption1(), v.getOption2(), v.getOption3()};
        for (int i = 0; i < count; i++) result.add(all[i] == null ? "" : all[i]);
        return result;
    }

    private static List<String> optionNames(OurProduct item) {
        String names = item.getOptionNames();
        return names == null || names.isBlank() ? List.of() : Arrays.asList(names.split("\\|"));
    }

    private List<Map<String, Object>> views(List<OurProduct> items, Map<Long, List<OurProductVariant>> byItem, boolean admin) {
        List<Long> productIds = new ArrayList<>();
        List<String> imageLookup = new ArrayList<>();
        for (OurProduct item : items) {
            imageLookup.addAll(gallery(item));
            if (item.getMainImageId() != null) imageLookup.add(item.getMainImageId());
            if (item.getProduct().getMainImageUploadId() != null) imageLookup.add(item.getProduct().getMainImageUploadId());
            readStory(item.getStoryBlocks()).forEach(b -> { if (b.imageId() != null) imageLookup.add(b.imageId()); });
            for (OurProductVariant v : byItem.get(item.getId())) {
                productIds.add(v.getProduct().getProductId());
                imageLookup.addAll(v.imageIdList());
            }
        }
        // HashMap: lookups below may use a null id.
        Map<String, UploadResponse> images = new HashMap<>(imageLookup.isEmpty() ? Map.of() : uploadService.getUploadResponses(imageLookup));
        Map<Long, ProductReviewSummary> summaries = productIds.isEmpty() ? Map.of() : reviews.getSummaries(productIds);
        return items.stream().map(item -> view(item, byItem.get(item.getId()), images, summaries, admin)).toList();
    }

    private Map<String, Object> view(OurProduct item, List<OurProductVariant> all, Map<String, UploadResponse> images,
            Map<Long, ProductReviewSummary> summaries, boolean admin) {
        Product anchor = item.getProduct();
        boolean soon = isComingSoon(item);
        boolean showPrice = Boolean.TRUE.equals(item.getShowPriceWhenComingSoon());
        // Customers never see the price of a coming-soon page unless it was switched on for display.
        boolean hidePrice = !admin && soon && !showPrice;
        List<String> galleryIds = gallery(item);
        String mainId = item.getMainImageId() != null ? item.getMainImageId()
                : anchor.getMainImageUploadId() != null ? anchor.getMainImageUploadId()
                : galleryIds.isEmpty() ? null : galleryIds.get(0);
        List<String> names = optionNames(item);
        List<OurProductVariant> shown = admin ? all : all.stream().filter(OurProductService::sellable).toList();
        ProductReviewSummary none = new ProductReviewSummary(0.0, 0L, 0L);

        List<Map<String, Object>> variantViews = new ArrayList<>();
        long reviewCount = 0, purchasers = 0, stock = 0;
        double ratingTotal = 0;
        OurProductVariant cheapest = null;
        for (OurProductVariant v : shown) {
            Product p = v.getProduct();
            ProductReviewSummary s = summaries.getOrDefault(p.getProductId(), none);
            reviewCount += s.reviewCount();
            purchasers += s.purchaserCount();
            ratingTotal += s.averageRating() * s.reviewCount();
            if (sellable(v)) {
                stock += p.getStockQuantity() == null ? 0 : p.getStockQuantity();
                if (cheapest == null || p.getPrice().compareTo(cheapest.getProduct().getPrice()) < 0) cheapest = v;
            }
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", v.getId());
            m.put("productId", p.getProductId());
            m.put("values", values(v, names.size()));
            m.put("name", p.getName());
            m.put("price", hidePrice ? null : p.getPrice());
            m.put("maxPrice", hidePrice ? null : p.getMaxPrice());
            m.put("stockQuantity", p.getStockQuantity());
            m.put("isActive", p.getIsActive());
            List<Map<String, Object>> own = v.imageIdList().stream().map(images::get).filter(Objects::nonNull).map(this::image).toList();
            m.put("imageIds", v.imageIdList());
            m.put("images", own);
            m.put("image", own.isEmpty() ? null : own.get(0));
            m.put("averageRating", s.averageRating());
            m.put("reviewCount", s.reviewCount());
            m.put("purchaserCount", s.purchaserCount());
            if (admin) {
                m.put("manufacturingCost", manufacturingCost(p));
                m.put("costFloor", company.cost(p));
            }
            variantViews.add(m);
        }
        Product face = cheapest != null ? cheapest.getProduct() : anchor;

        List<Map<String, Object>> options = new ArrayList<>();
        for (int i = 0; i < names.size(); i++) {
            Set<String> values = new LinkedHashSet<>();
            for (OurProductVariant v : shown) values.add(values(v, names.size()).get(i));
            options.add(Map.of("name", names.get(i), "values", List.copyOf(values)));
        }

        Map<String, Object> product = new LinkedHashMap<>();
        product.put("productId", anchor.getProductId());
        product.put("name", item.getName() != null ? item.getName() : anchor.getName());
        product.put("description", anchor.getDescription());
        product.put("price", hidePrice ? null : face.getPrice());
        product.put("maxPrice", hidePrice ? null : face.getMaxPrice());
        product.put("priceVaries", !hidePrice && shown.stream().filter(OurProductService::sellable)
                .map(v -> v.getProduct().getPrice()).filter(Objects::nonNull).map(BigDecimal::stripTrailingZeros).distinct().count() > 1);
        product.put("gstPercentage", anchor.getGstPercentage());
        product.put("hsnCode", anchor.getHsnCode());
        product.put("weightKg", anchor.getWeightKg());
        product.put("widthCm", anchor.getWidthCm());
        product.put("heightCm", anchor.getHeightCm());
        product.put("stockQuantity", stock);
        product.put("isActive", shown.stream().anyMatch(OurProductService::sellable));
        product.put("averageRating", reviewCount == 0 ? 0.0 : Math.round(ratingTotal / reviewCount * 10.0) / 10.0);
        product.put("reviewCount", reviewCount);
        product.put("purchaserCount", purchasers);
        product.put("categoryId", anchor.getCategory() == null ? null : anchor.getCategory().getCategoryId());
        product.put("categoryName", anchor.getCategory() == null ? null : anchor.getCategory().getCategoryName());
        product.put("categoryImageUrl", anchor.getCategory() == null ? null : anchor.getCategory().getCategoryImageUrl());

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", item.getId());
        result.put("productId", anchor.getProductId());
        result.put("name", product.get("name"));
        result.put("developedBy", item.getDevelopedBy());
        result.put("developers", developers(item.getDevelopedBy()));
        result.put("about", item.getAbout());
        result.put("mainImageId", item.getMainImageId());
        result.put("mainImage", image(images.get(mainId)));
        result.put("galleryImageIds", galleryIds);
        result.put("gallery", galleryIds.stream().map(images::get).filter(Objects::nonNull).map(this::image).toList());
        result.put("youtubeUrl", item.getYoutubeUrl());
        result.put("videoOrientation", item.getVideoOrientation() == null
                ? OurProduct.VideoOrientation.HORIZONTAL : item.getVideoOrientation());
        result.put("displayOrder", item.getDisplayOrder());
        result.put("published", item.isPublished());
        result.put("comingSoon", soon);
        result.put("showPriceWhenComingSoon", showPrice);
        result.put("updatedAt", item.getUpdatedAt());
        List<Map<String, Object>> story = new ArrayList<>();
        for (StoryBlock b : readStory(item.getStoryBlocks())) {
            Map<String, Object> image = image(images.get(b.imageId()));
            if (!admin && image == null && b.title() == null) continue;
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("imageId", b.imageId());
            m.put("image", image);
            m.put("title", b.title());
            m.put("text", b.text());
            m.put("layout", b.layout());
            m.put("theme", b.theme());
            story.add(m);
        }
        result.put("storyTitle", item.getStoryTitle() != null ? item.getStoryTitle() : DEFAULT_STORY_TITLE);
        result.put("storyBlocks", story);
        result.put("options", options);
        result.put("variants", variantViews);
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

    private static String required(String value, String label) {
        if (value == null) throw new BadRequestException(label + " is required");
        return value;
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
