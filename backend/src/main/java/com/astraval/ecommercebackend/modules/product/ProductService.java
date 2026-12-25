package com.astraval.ecommercebackend.modules.product;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.common.exception.ResourceNotFoundException;
import com.astraval.ecommercebackend.common.util.SecurityUtil;
import com.astraval.ecommercebackend.modules.category.Category;
import com.astraval.ecommercebackend.modules.category.CategoryRepository;
import com.astraval.ecommercebackend.modules.product.dto.CategoryProductsPageResponse;
import com.astraval.ecommercebackend.modules.product.dto.CategoryProductsResponse;
import com.astraval.ecommercebackend.modules.product.dto.CreateProductRequest;
import com.astraval.ecommercebackend.modules.product.dto.ProductDetailResponse;
import com.astraval.ecommercebackend.modules.product.dto.ProductPageResponse;
import com.astraval.ecommercebackend.modules.product.dto.ProductResponse;
import com.astraval.ecommercebackend.modules.product.dto.UpdateProductRequest;
import com.astraval.ecommercebackend.modules.product.review.ProductReviewService;
import com.astraval.ecommercebackend.modules.product.review.dto.ProductReviewSummary;
import com.astraval.ecommercebackend.modules.upload.UploadService;
import com.astraval.ecommercebackend.modules.upload.UploadRepository;
import com.astraval.ecommercebackend.modules.upload.UploadType;
import com.astraval.ecommercebackend.modules.upload.dto.UploadResponse;

@Service
public class ProductService {
    private static final int MAX_PAGE_SIZE = 100;
    private static final Sort PRODUCT_SORT = Sort.by(Sort.Direction.DESC, "createdDt");
    private static final Sort CATEGORY_SORT = Sort.by(Sort.Direction.ASC, "categoryName");

    private final com.astraval.ecommercebackend.modules.backoffice.inventory.InventoryService inventory;
    private final com.astraval.ecommercebackend.modules.backoffice.company.CompanyService company;
    private final com.astraval.ecommercebackend.modules.backoffice.vendor.VendorRepository vendors;
    private final com.astraval.ecommercebackend.modules.backoffice.vendor.VendorProductPriceRepository vendorPrices;
    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final SecurityUtil securityUtil;
    private final UploadService uploadService;
    private final UploadRepository uploadRepository;
    private final ProductReviewService productReviewService;
    private final com.astraval.ecommercebackend.modules.backoffice.customer.CustomerPriceHistoryRepository customerPriceHistory;
    private final com.astraval.ecommercebackend.modules.backoffice.vendor.VendorPriceHistoryRepository vendorPriceHistory;

    @Autowired public ProductService(
            ProductRepository productRepository,
            CategoryRepository categoryRepository,
            SecurityUtil securityUtil,
            UploadService uploadService,
            UploadRepository uploadRepository,
            ProductReviewService productReviewService,
            com.astraval.ecommercebackend.modules.backoffice.inventory.InventoryService inventory,
            com.astraval.ecommercebackend.modules.backoffice.company.CompanyService company,
            com.astraval.ecommercebackend.modules.backoffice.vendor.VendorRepository vendors,
            com.astraval.ecommercebackend.modules.backoffice.vendor.VendorProductPriceRepository vendorPrices,
            com.astraval.ecommercebackend.modules.backoffice.customer.CustomerPriceHistoryRepository customerPriceHistory,
            com.astraval.ecommercebackend.modules.backoffice.vendor.VendorPriceHistoryRepository vendorPriceHistory) {
        this.vendors = vendors; this.vendorPrices = vendorPrices;
        this.inventory=inventory;this.company=company;
        this.productRepository = productRepository;
        this.categoryRepository = categoryRepository;
        this.securityUtil = securityUtil;
        this.uploadService = uploadService;
        this.uploadRepository = uploadRepository;
        this.productReviewService = productReviewService;
        this.customerPriceHistory=customerPriceHistory;
        this.vendorPriceHistory=vendorPriceHistory;
    }
    ProductService(ProductRepository products,CategoryRepository categories,SecurityUtil security,UploadService uploads,UploadRepository uploadRepository,
            ProductReviewService reviews,com.astraval.ecommercebackend.modules.backoffice.inventory.InventoryService inventory,
            com.astraval.ecommercebackend.modules.backoffice.company.CompanyService company,com.astraval.ecommercebackend.modules.backoffice.vendor.VendorRepository vendors,
            com.astraval.ecommercebackend.modules.backoffice.vendor.VendorProductPriceRepository vendorPrices) {
        this(products,categories,security,uploads,uploadRepository,reviews,inventory,company,vendors,vendorPrices,null,null);
    }

    /** Admin list. {@code sort} is a key of adminProductSort; blank keeps the newest-first order. */
    @Transactional(readOnly = true)
    public ProductPageResponse getAllProducts(int page, int size, String query, String sort, AdminProductFilter filter) {
        validatePageRequest(page, size);
        String normalizedQuery = normalizeSearchQuery(query);
        Page<Product> productPage = productRepository.searchAllProducts(
                normalizedQuery,
                filter,
                PageRequest.of(page, size, adminProductSort(sort)));
        return toProductPageResponse(productPage);
    }

    /** Validates the admin list filters. Blank or "ALL" means not filtered. */
    public static AdminProductFilter adminProductFilter(String status, String stock, Integer categoryId, BigDecimal gstPercentage,
            BigDecimal minPrice, BigDecimal maxPrice, String tag) {
        String normalizedStatus = filterValue(status, Set.of("ACTIVE", "INACTIVE"), "Unsupported status filter");
        String normalizedStock = filterValue(stock, Set.of("IN", "OUT", "LOW"), "Unsupported stock filter");
        String normalizedTag = filterValue(tag, Set.of("FLASH_SALES", "TRENDING_PRODUCTS", "NONE"), "Unsupported tag filter");
        if (minPrice != null && minPrice.signum() < 0 || maxPrice != null && maxPrice.signum() < 0) {
            throw new BadRequestException("Price filter cannot be negative");
        }
        if (minPrice != null && maxPrice != null && minPrice.compareTo(maxPrice) > 0) {
            throw new BadRequestException("Minimum price cannot be more than maximum price");
        }
        if (gstPercentage != null && gstPercentage.signum() < 0) {
            throw new BadRequestException("GST filter cannot be negative");
        }
        return new AdminProductFilter(normalizedStatus, normalizedStock, categoryId, gstPercentage, minPrice, maxPrice, normalizedTag);
    }

    private static String filterValue(String value, Set<String> allowed, String message) {
        if (value == null || value.isBlank() || "ALL".equalsIgnoreCase(value.trim())) {
            return null;
        }
        String normalized = value.trim().toUpperCase(Locale.ROOT);
        if (!allowed.contains(normalized)) {
            throw new BadRequestException(message);
        }
        return normalized;
    }

    private static Sort adminProductSort(String sort) {
        if (sort == null || sort.isBlank()) {
            return PRODUCT_SORT;
        }
        return switch (sort) {
            case "stock_asc" -> Sort.by(Sort.Direction.ASC, "stockQuantity");
            case "stock_desc" -> Sort.by(Sort.Direction.DESC, "stockQuantity");
            case "price_asc" -> Sort.by(Sort.Direction.ASC, "price");
            case "price_desc" -> Sort.by(Sort.Direction.DESC, "price");
            case "gst_asc" -> Sort.by(Sort.Direction.ASC, "gstPercentage");
            case "gst_desc" -> Sort.by(Sort.Direction.DESC, "gstPercentage");
            default -> throw new BadRequestException("Unsupported product sort");
        };
    }

    @Transactional(readOnly = true)
    public ProductPageResponse getAllActiveProducts(int page, int size, String query) {
        validatePageRequest(page, size);
        String normalizedQuery = normalizeSearchQuery(query);
        Page<Product> productPage = productRepository.searchActiveProducts(
                normalizedQuery,
                PageRequest.of(page, size, PRODUCT_SORT));
        return toProductPageResponse(productPage);
    }

    @Transactional(readOnly = true)
    public ProductPageResponse getRandomActiveProducts(int page, int size) {
        validatePageRequest(page, size);
        List<Product> active = new ArrayList<>(productRepository.findByIsActiveTrue().stream()
                .filter(p -> !Boolean.TRUE.equals(p.getCatalogHidden())).toList());
        java.util.Collections.shuffle(active);
        int start = Math.min(page * size, active.size());
        int end = Math.min(start + size, active.size());
        return toProductPageResponse(new PageImpl<>(active.subList(start, end), PageRequest.of(page, size), active.size()));
    }

    @Transactional
    public ProductResponse createProduct(CreateProductRequest request) {
        Long actorUserId = getCurrentUserId();

        var vendor = vendors.findById(request.vendorId())
                .orElseThrow(() -> new BadRequestException("Vendor not found"));
        if (!vendor.isActive()) throw new BadRequestException("Vendor is inactive");
        BigDecimal cost = request.purchaseUnitPrice().divide(BigDecimal.valueOf(request.piecesPerUnit()), 4, java.math.RoundingMode.HALF_UP);
        if (request.price().compareTo(cost) <= 0) throw new BadRequestException("Selling price must be strictly above purchase cost per piece");
        Product product = new Product();
        product.setHsnCode(request.hsnCode());
        product.setBaseUnit("PCS");
        product.setPurchaseCost(cost);
        product.setLatestPurchaseCost(cost);
        product.setAveragePurchaseCost(cost);
        product.setName(request.name().trim());
        product.setDescription(request.description());
        product.setPrice(request.price());
        product.setMaxPrice(resolveMaxPrice(request.maxPrice(), request.price()));
        product.setGstPercentage(request.gstPercentage());
        product.setStockQuantity(0);
        product.setWidthCm(request.widthCm());
        product.setHeightCm(request.heightCm());
        product.setWeightKg(request.weightKg());
        product.setCategory(resolveCategory(request.categoryId()));
        product.setMainImageUploadId(trimToNull(request.mainImageUploadId()));
        product.setProductTag(request.productTag());
        // Images need a persisted product ID; publish only through readiness-checked activation.
        product.setIsActive(false);
        product.setCreatedBy(actorUserId);
        product.setCreatedDt(LocalDateTime.now());
        Product savedProduct = productRepository.save(product);
        var supplierProduct = new com.astraval.ecommercebackend.modules.backoffice.vendor.VendorProductPrice();
        supplierProduct.setVendorId(vendor.getId());
        supplierProduct.setProductId(savedProduct.getProductId());
        supplierProduct.setVendorProductName(request.vendorProductName().trim());
        supplierProduct.setUnit(request.vendorUnit().trim());
        supplierProduct.setPiecesPerUnit(request.piecesPerUnit());
        supplierProduct.setUnitPrice(request.purchaseUnitPrice());
        vendorPrices.save(supplierProduct);
        if(vendorPriceHistory!=null) { // The production repository is always present; direct legacy unit tests may omit it.
            var history=new com.astraval.ecommercebackend.modules.backoffice.vendor.VendorPriceHistory();
            history.setVendorId(vendor.getId());history.setProductId(savedProduct.getProductId());history.setNewUnitPrice(request.purchaseUnitPrice());history.setChangedBy(actorUserId);
            vendorPriceHistory.save(history);
        }
        inventory.apply(savedProduct,request.stockQuantity(),"OPENING_STOCK",savedProduct.getProductId().toString(),actorUserId);
        validateMainImageUploadId(savedProduct.getMainImageUploadId(), savedProduct.getProductId());
        return toProductResponse(savedProduct);
    }

    @Transactional
    public ProductResponse updateProduct(Long productId, UpdateProductRequest request) {
        Long actorUserId = getCurrentUserId();
        Product product = productRepository.findForStockUpdate(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));

        BigDecimal oldSellingPrice=product.getPrice();
        product.setName(request.name().trim());
        product.setDescription(request.description());
        product.setPrice(request.price());
        product.setMaxPrice(resolveMaxPrice(request.maxPrice(), request.price()));
        product.setGstPercentage(request.gstPercentage());
        if(!java.util.Objects.equals(product.getStockQuantity(),request.stockQuantity())) {
            if(request.expectedStockQuantity()==null || !java.util.Objects.equals(request.expectedStockQuantity(),product.getStockQuantity()))
                throw new BadRequestException("Stock changed or its original value is missing. Reload the product before adjusting inventory.");
            inventory.apply(product,request.stockQuantity()-product.getStockQuantity(),"CATALOG_ADJUSTMENT",java.util.UUID.randomUUID().toString(),actorUserId);
        }
        var floor=company.cost(product);
        if(floor!=null && request.price().compareTo(floor)<=0)throw new BadRequestException("Selling price must be strictly above purchase cost");
        product.setWidthCm(request.widthCm());
        product.setHeightCm(request.heightCm());
        product.setWeightKg(request.weightKg());
        product.setCategory(resolveCategory(request.categoryId()));
        product.setMainImageUploadId(trimToNull(request.mainImageUploadId()));
        product.setProductTag(request.productTag());
        product.setModifiedBy(actorUserId);
        validateMainImageUploadId(product.getMainImageUploadId(), product.getProductId());

        Product saved=productRepository.save(product);
        if(oldSellingPrice==null||oldSellingPrice.compareTo(request.price())!=0){
            if(customerPriceHistory!=null){var history=new com.astraval.ecommercebackend.modules.backoffice.customer.CustomerPriceHistory();history.setProductId(productId);history.setOldPrice(oldSellingPrice);history.setNewPrice(request.price());history.setChangedBy(actorUserId);customerPriceHistory.save(history);}
        }
        return toProductResponse(saved);
    }

    @Transactional
    public ProductResponse activateProduct(Long productId) {
        return updateProductStatus(productId, true);
    }

    @Transactional
    public ProductResponse deactivateProduct(Long productId) {
        return updateProductStatus(productId, false);
    }

    @Transactional(readOnly = true)
    public ProductDetailResponse getProductDetails(Long productId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));
        if (!Boolean.TRUE.equals(product.getIsActive()) && !securityUtil.hasRole("SUPER_ADMIN")) {
            throw new ResourceNotFoundException("We are working hard to provide this product at the best possible price. Please check back soon.");
        }
        return toProductDetailResponse(product);
    }

    @Transactional(readOnly = true)
    public ProductPageResponse getProductsByCategory(Integer categoryId, int page, int size, String query) {
        assertCategoryExists(categoryId);
        validatePageRequest(page, size);
        String normalizedQuery = normalizeSearchQuery(query);
        Page<Product> productPage = productRepository.searchProductsByCategory(
                categoryId,
                normalizedQuery,
                PageRequest.of(page, size, PRODUCT_SORT));
        return toProductPageResponse(productPage);
    }

    @Transactional(readOnly = true)
    public ProductPageResponse getActiveProductsByCategory(Integer categoryId, int page, int size, String query) {
        assertCategoryExists(categoryId);
        validatePageRequest(page, size);
        String normalizedQuery = normalizeSearchQuery(query);
        Page<Product> productPage = productRepository.searchActiveProductsByCategory(
                categoryId,
                normalizedQuery,
                PageRequest.of(page, size, PRODUCT_SORT));
        return toProductPageResponse(productPage);
    }

    @Transactional(readOnly = true)
    public CategoryProductsPageResponse getActiveCategoriesWithActiveProducts(int page, int size, String query) {
        validatePageRequest(page, size);
        String normalizedQuery = normalizeSearchQuery(query);
        Page<Category> categoryPage = categoryRepository.searchActiveCategoriesWithActiveProducts(
                normalizedQuery,
                PageRequest.of(page, size, CATEGORY_SORT));
        return toCategoryProductsPageResponse(categoryPage, normalizedQuery, true);
    }

    @Transactional(readOnly = true)
    public CategoryProductsPageResponse getAllCategoriesWithAllProductsForAdmin(int page, int size, String query) {
        validatePageRequest(page, size);
        String normalizedQuery = normalizeSearchQuery(query);
        Page<Category> categoryPage = categoryRepository.searchAllCategories(
                normalizedQuery,
                PageRequest.of(page, size, CATEGORY_SORT));
        return toCategoryProductsPageResponse(categoryPage, normalizedQuery, false);
    }

    private ProductResponse updateProductStatus(Long productId, boolean active) {
        Long actorUserId = getCurrentUserId();
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));

        if (active) validateReadyForListing(product);
        product.setIsActive(active);
        product.setModifiedBy(actorUserId);

        return toProductResponse(productRepository.save(product));
    }

    public record CreationVendor(Long id, String name) {}

    @Transactional(readOnly = true)
    public List<CreationVendor> getCreationVendors() {
        return vendors.findAll(Sort.by("name")).stream().filter(vendor -> vendor.isActive())
                .map(vendor -> new CreationVendor(vendor.getId(), vendor.getName())).toList();
    }

    private void validateReadyForListing(Product product) {
        if (product.getHsnCode() == null || !product.getHsnCode().matches("[0-9]{4}|[0-9]{6}|[0-9]{8}"))
            throw new BadRequestException("A valid HSN code is required before activation");
        if (product.getDescription() == null || product.getDescription().isBlank() || product.getCategory() == null)
            throw new BadRequestException("Description and category are required before activation");
        if (trimToNull(product.getMainImageUploadId()) == null)
            throw new BadRequestException("A main product image is required before activation");
        validateMainImageUploadId(product.getMainImageUploadId(), product.getProductId());
        var cost = company.cost(product);
        if (cost == null || product.getPrice() == null || product.getPrice().compareTo(cost) <= 0)
            throw new BadRequestException("Selling price must be strictly above a recorded purchase cost before activation");
        boolean hasVendor = vendorPrices.findByProductIdAndActiveTrue(product.getProductId()).stream()
                .anyMatch(price -> vendors.findById(price.getVendorId()).map(vendor -> vendor.isActive()).orElse(false));
        if (!hasVendor) throw new BadRequestException("An active vendor product mapping is required before activation");
    }

    private Category resolveCategory(Integer categoryId) {
        if (categoryId == null) {
            return null;
        }
        return categoryRepository.findById(categoryId)
                .orElseThrow(() -> new BadRequestException("Category not found"));
    }

    private void assertCategoryExists(Integer categoryId) {
        if (!categoryRepository.existsById(categoryId)) {
            throw new ResourceNotFoundException("Category not found");
        }
    }

    private void validatePageRequest(int page, int size) {
        if (page < 0) {
            throw new BadRequestException("Page must be greater than or equal to 0");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new BadRequestException("Size must be between 1 and " + MAX_PAGE_SIZE);
        }
    }

    private Long getCurrentUserId() {
        String sub = securityUtil.getCurrentSub();
        try {
            return Long.parseLong(sub);
        } catch (NumberFormatException ex) {
            throw new BadRequestException("Invalid authenticated user identifier");
        }
    }

    private ProductResponse toProductResponse(Product product) {
        UploadResponse mainImage = uploadService.getUploadResponse(product.getMainImageUploadId());
        return toProductResponse(product, mainImage, getReviewSummary(product.getProductId()));
    }

    private ProductResponse toProductResponse(Product product, UploadResponse mainImage) {
        return toProductResponse(product, mainImage, getReviewSummary(product.getProductId()));
    }

    private ProductResponse toProductResponse(Product product, UploadResponse mainImage, ProductReviewSummary reviewSummary) {
        Category category = product.getCategory();
        return new ProductResponse(
                product.getProductId(),
                product.getName(),
                product.getDescription(),
                product.getPrice(),
                resolveResponseMaxPrice(product),
                product.getGstPercentage(),
                product.getStockQuantity(),
                product.getWidthCm(),
                product.getHeightCm(),
                product.getWeightKg(),
                product.getMainImageUploadId(),
                mainImage != null ? mainImage.processingStatus() : null,
                mainImage != null ? mainImage.thumbnailUrl() : null,
                mainImage != null ? mainImage.mediumUrl() : null,
                mainImage != null ? mainImage.largeUrl() : null,
                product.getProductTag(),
                category != null ? category.getCategoryId() : null,
                category != null ? category.getCategoryName() : null,
                product.getIsActive(),
                reviewSummary.averageRating(),
                reviewSummary.reviewCount(),
                reviewSummary.purchaserCount(),
                product.getCreatedDt(),
                product.getModifiedDt());
    }

    private ProductPageResponse toProductPageResponse(Page<Product> productPage) {
        Map<String, UploadResponse> imagesById = getMainImagesByUploadId(productPage.getContent());
        Map<Long, ProductReviewSummary> reviewsByProductId = productReviewService.getSummaries(
                productPage.getContent().stream().map(Product::getProductId).toList());
        List<ProductResponse> content = productPage.getContent().stream()
                .map(product -> toProductResponse(product, getMainImage(imagesById, product),
                        reviewFor(reviewsByProductId, product.getProductId())))
                .toList();
        return new ProductPageResponse(
                content,
                productPage.getNumber(),
                productPage.getSize(),
                productPage.getTotalElements(),
                productPage.getTotalPages(),
                productPage.isFirst(),
                productPage.isLast());
    }

    private CategoryProductsPageResponse toCategoryProductsPageResponse(
            Page<Category> categoryPage,
            String query,
            boolean activeOnly) {
        List<Category> categories = categoryPage.getContent();
        if (categories.isEmpty()) {
            return new CategoryProductsPageResponse(
                    List.of(),
                    categoryPage.getNumber(),
                    categoryPage.getSize(),
                    categoryPage.getTotalElements(),
                    categoryPage.getTotalPages(),
                    categoryPage.isFirst(),
                    categoryPage.isLast());
        }

        List<Integer> categoryIds = categories.stream().map(Category::getCategoryId).toList();
        List<Product> products = activeOnly
                ? productRepository.findByCategoryCategoryIdInAndIsActiveTrue(categoryIds).stream()
                        .filter(p -> !Boolean.TRUE.equals(p.getCatalogHidden())).toList()
                : productRepository.findByCategoryCategoryIdIn(categoryIds);
        Map<String, UploadResponse> imagesById = getMainImagesByUploadId(products);
        Map<Long, ProductReviewSummary> reviewsByProductId = productReviewService.getSummaries(
                products.stream().map(Product::getProductId).toList());

        Map<Integer, List<Product>> allProductsByCategoryId = new HashMap<>();
        Map<Integer, List<Product>> matchedProductsByCategoryId = new HashMap<>();
        for (Product product : products) {
            if (product.getCategory() == null || product.getCategory().getCategoryId() == null) {
                continue;
            }
            Integer categoryId = product.getCategory().getCategoryId();
            allProductsByCategoryId.computeIfAbsent(categoryId, key -> new ArrayList<>()).add(product);
            if (query == null || productMatchesQuery(product, query)) {
                matchedProductsByCategoryId.computeIfAbsent(categoryId, key -> new ArrayList<>()).add(product);
            }
        }

        List<CategoryProductsResponse> content = new ArrayList<>();
        for (Category category : categories) {
            Integer categoryId = category.getCategoryId();
            List<Product> categoryProducts;
            if (query == null || textMatches(category.getCategoryName(), query)) {
                categoryProducts = allProductsByCategoryId.getOrDefault(categoryId, List.of());
            } else {
                categoryProducts = matchedProductsByCategoryId.getOrDefault(categoryId, List.of());
            }

            List<ProductResponse> productResponses = categoryProducts.stream()
                    .map(product -> toProductResponse(product, getMainImage(imagesById, product),
                            reviewFor(reviewsByProductId, product.getProductId())))
                    .toList();
            content.add(new CategoryProductsResponse(
                    categoryId,
                    category.getCategoryName(),
                    productResponses));
        }

        return new CategoryProductsPageResponse(
                content,
                categoryPage.getNumber(),
                categoryPage.getSize(),
                categoryPage.getTotalElements(),
                categoryPage.getTotalPages(),
                categoryPage.isFirst(),
                categoryPage.isLast());
    }

    private String normalizeSearchQuery(String query) {
        if (query == null) {
            return null;
        }
        String normalized = query.trim();
        return normalized.isEmpty() ? null : normalized;
    }

    private Map<String, UploadResponse> getMainImagesByUploadId(List<Product> products) {
        List<String> uploadIds = products.stream()
                .map(Product::getMainImageUploadId)
                .filter(id -> id != null && !id.isBlank())
                .distinct()
                .toList();
        return uploadService.getUploadResponses(uploadIds);
    }

    private UploadResponse getMainImage(Map<String, UploadResponse> imagesById, Product product) {
        String uploadId = product.getMainImageUploadId();
        return uploadId == null || uploadId.isBlank() ? null : imagesById.get(uploadId);
    }

    private boolean productMatchesQuery(Product product, String query) {
        return textMatches(product.getName(), query) || textMatches(product.getDescription(), query);
    }

    private boolean textMatches(String value, String query) {
        if (value == null || query == null) {
            return false;
        }
        return value.toLowerCase(Locale.ROOT).contains(query.toLowerCase(Locale.ROOT));
    }

    private ProductDetailResponse toProductDetailResponse(Product product) {
        Category category = product.getCategory();
        List<UploadResponse> images = uploadService.getProductImagesByRelatedId(String.valueOf(product.getProductId()));
        ProductReviewSummary reviewSummary = getReviewSummary(product.getProductId());
        return new ProductDetailResponse(
                product.getProductId(),
                product.getName(),
                product.getDescription(),
                product.getPrice(),
                resolveResponseMaxPrice(product),
                product.getGstPercentage(),
                product.getStockQuantity(),
                product.getWidthCm(),
                product.getHeightCm(),
                product.getWeightKg(),
                product.getMainImageUploadId(),
                product.getProductTag(),
                product.getIsActive(),
                category != null ? category.getCategoryId() : null,
                category != null ? category.getCategoryName() : null,
                images,
                reviewSummary.averageRating(),
                reviewSummary.reviewCount(),
                reviewSummary.purchaserCount(),
                product.getCreatedDt(),
                product.getModifiedDt());
    }

    private void validateMainImageUploadId(String mainImageUploadId, Long productId) {
        if (mainImageUploadId == null) {
            return;
        }

        boolean exists = uploadRepository.existsByUploadIdAndRelatedIdAndUploadTypeAndIsActiveTrue(
                mainImageUploadId,
                String.valueOf(productId),
                UploadType.PRODUCT_IMAGE.name());
        if (!exists) {
            throw new BadRequestException("Main image upload id does not belong to this product");
        }
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private BigDecimal resolveMaxPrice(BigDecimal maxPrice, BigDecimal price) {
        BigDecimal effectiveMaxPrice = maxPrice != null ? maxPrice : price;
        if (effectiveMaxPrice == null) {
            return null;
        }
        if (price != null && effectiveMaxPrice.compareTo(price) < 0) {
            throw new BadRequestException("Max price must be greater than or equal to price");
        }
        return effectiveMaxPrice;
    }

    private BigDecimal resolveResponseMaxPrice(Product product) {
        return product.getMaxPrice() != null ? product.getMaxPrice() : product.getPrice();
    }

    private ProductReviewSummary getReviewSummary(Long productId) {
        return productReviewService.getSummaries(List.of(productId)).get(productId);
    }

    private ProductReviewSummary reviewFor(Map<Long, ProductReviewSummary> summaries, Long productId) {
        return summaries.getOrDefault(productId, new ProductReviewSummary(0.0, 0L, 0L));
    }
}
