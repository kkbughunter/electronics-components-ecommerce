package com.astraval.ecommercebackend.modules.product;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import org.junit.jupiter.api.Test;
import com.astraval.ecommercebackend.common.exception.ResourceNotFoundException;
import com.astraval.ecommercebackend.common.util.SecurityUtil;
import com.astraval.ecommercebackend.modules.category.CategoryRepository;
import com.astraval.ecommercebackend.modules.product.review.ProductReviewService;
import com.astraval.ecommercebackend.modules.upload.*;

class PublicProductVisibilityTests {
    private final ProductRepository products = mock(ProductRepository.class);
    private final SecurityUtil security = mock(SecurityUtil.class);
    private final UploadService uploads = mock(UploadService.class);
    private final ProductReviewService reviews = mock(ProductReviewService.class);
    private final ProductService service = new ProductService(products, mock(CategoryRepository.class), security,
            uploads, mock(UploadRepository.class), reviews,
            mock(com.astraval.ecommercebackend.modules.backoffice.inventory.InventoryService.class),
            mock(com.astraval.ecommercebackend.modules.backoffice.company.CompanyService.class),
            mock(com.astraval.ecommercebackend.modules.backoffice.vendor.VendorRepository.class),
            mock(com.astraval.ecommercebackend.modules.backoffice.vendor.VendorProductPriceRepository.class));

    @Test void publicCannotOpenInactiveProductButSuperAdminCan() {
        Product inactive = product(22L, false);
        when(products.findById(22L)).thenReturn(Optional.of(inactive));
        when(reviews.getSummaries(anyList())).thenReturn(Map.of(22L,
                new com.astraval.ecommercebackend.modules.product.review.dto.ProductReviewSummary(0.0, 0L, 0L)));
        when(uploads.getProductImagesByRelatedId("22")).thenReturn(List.of());

        assertThatThrownBy(() -> service.getProductDetails(22L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("working hard to provide this product at the best possible price");

        when(security.hasRole("SUPER_ADMIN")).thenReturn(true);
        assertThat(service.getProductDetails(22L).productId()).isEqualTo(22L);
    }

    @Test void randomHomeProductsContainOnlyActiveProductsAndVaryAcrossVisits() {
        List<Product> active = java.util.stream.LongStream.rangeClosed(1, 8)
                .mapToObj(id -> product(id, true)).toList();
        when(products.findByIsActiveTrue()).thenReturn(active);
        when(uploads.getUploadResponses(anyList())).thenReturn(Map.of());
        when(reviews.getSummaries(anyList())).thenReturn(Map.of());

        Set<List<Long>> orders = new HashSet<>();
        for (int i = 0; i < 8; i++) {
            var page = service.getRandomActiveProducts(0, 8);
            assertThat(page.content()).allMatch(item -> Boolean.TRUE.equals(item.isActive()));
            orders.add(page.content().stream().map(item -> item.productId()).toList());
        }
        assertThat(orders).hasSizeGreaterThan(1);
    }

    private Product product(Long id, boolean active) {
        Product product = new Product();
        product.setProductId(id); product.setName("Product " + id); product.setDescription("Description");
        product.setPrice(new BigDecimal("100.00")); product.setIsActive(active); product.setCreatedDt(LocalDateTime.now());
        return product;
    }
}
