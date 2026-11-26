package com.astraval.ecommercebackend.modules.product;
import com.astraval.ecommercebackend.modules.backoffice.company.CompanyService;
import com.astraval.ecommercebackend.modules.backoffice.inventory.InventoryService;
import com.astraval.ecommercebackend.modules.backoffice.vendor.Vendor;
import com.astraval.ecommercebackend.modules.backoffice.vendor.VendorProductPrice;
import com.astraval.ecommercebackend.modules.backoffice.vendor.VendorProductPriceRepository;
import com.astraval.ecommercebackend.modules.backoffice.vendor.VendorRepository;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import java.math.BigDecimal;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.astraval.ecommercebackend.modules.product.dto.CreateProductRequest;
import com.astraval.ecommercebackend.modules.category.CategoryRepository;
import com.astraval.ecommercebackend.modules.product.review.ProductReviewService;
import com.astraval.ecommercebackend.modules.product.review.dto.ProductReviewSummary;
import com.astraval.ecommercebackend.modules.upload.*;
import com.astraval.ecommercebackend.common.util.SecurityUtil;
import jakarta.validation.Validation;

@ExtendWith(MockitoExtension.class)
class ProductCreationTests {
    @Mock ProductRepository products;
    @Mock CategoryRepository categories;
    @Mock SecurityUtil security;
    @Mock UploadService uploads;
    @Mock UploadRepository uploadRepository;
    @Mock ProductReviewService reviews;
    @Mock InventoryService inventory;
    @Mock CompanyService company;
    @Mock VendorRepository vendors;
    @Mock VendorProductPriceRepository prices;
    @InjectMocks ProductService service;

    private CreateProductRequest request(String extra) throws Exception {
        return new ObjectMapper().configure(com.fasterxml.jackson.databind.DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false)
            .readValue("""
              {"name":"Board","description":"Controller board","price":100,"gstPercentage":18,
               "stockQuantity":10,"widthCm":5,"heightCm":3,"weightKg":0.1,"categoryId":1,"isActive":false,
               "hsnCode":"85340000","vendorId":7,"vendorProductName":"Supplier board","vendorUnit":"BOX",
               "piecesPerUnit":10,"purchaseUnitPrice":500
              """ + extra + "}", CreateProductRequest.class);
    }

    @Test void requiresSupplierAndTaxDetails() throws Exception {
        var missing = new ObjectMapper().readValue("{}", CreateProductRequest.class);
        try(var factory = Validation.buildDefaultValidatorFactory()) {
            assertThat(factory.getValidator().validate(missing)).extracting(v -> v.getPropertyPath().toString())
                .contains("hsnCode", "vendorId", "vendorProductName", "vendorUnit", "piecesPerUnit", "purchaseUnitPrice", "categoryId", "description");
        }
    }

    @Test void rejectsMalformedHsnAndInvalidSupplierNumbers() throws Exception {
        try (var factory = Validation.buildDefaultValidatorFactory()) {
            var validator = factory.getValidator();
            for (String hsn : List.of("123", "12345", "ABCDEFGH", "123456789")) {
                assertThat(validator.validateValue(CreateProductRequest.class, "hsnCode", hsn)).isNotEmpty();
            }
            assertThat(validator.validateValue(CreateProductRequest.class, "piecesPerUnit", 0)).isNotEmpty();
            assertThat(validator.validateValue(CreateProductRequest.class, "vendorId", 0L)).isNotEmpty();
            assertThat(validator.validateValue(CreateProductRequest.class, "purchaseUnitPrice", new BigDecimal("-1"))).isNotEmpty();
            assertThat(validator.validateValue(CreateProductRequest.class, "purchaseUnitPrice", new BigDecimal("1.001"))).isNotEmpty();
            assertThat(validator.validate(request(""))).isEmpty();
        }
    }

    @Test void rejectsInactiveVendorBeforePersisting() throws Exception {
        when(security.getCurrentSub()).thenReturn("1");
        var vendor = new Vendor(); vendor.setActive(false);
        lenient().when(vendors.findById(7L)).thenReturn(Optional.of(vendor));
        assertThatThrownBy(() -> service.createProduct(request(""))).hasMessageContaining("inactive");
        verify(products, never()).save(any());
    }

    @Test void savesSupplierMappingPerPieceCostsAndInactiveDraft() throws Exception {
        when(security.getCurrentSub()).thenReturn("1");
        var vendor = new Vendor(); vendor.setId(7L);
        when(vendors.findById(7L)).thenReturn(Optional.of(vendor));
        var category = new com.astraval.ecommercebackend.modules.category.Category(); category.setCategoryId(1);
        when(categories.findById(1)).thenReturn(Optional.of(category));
        when(products.save(any())).thenAnswer(call -> { Product p = call.getArgument(0); p.setProductId(9L); return p; });
        when(reviews.getSummaries(List.of(9L))).thenReturn(Map.of(9L, new ProductReviewSummary(0.0, 0L, 0L)));
        service.createProduct(request(",\"isActive\":true"));
        var captured = ArgumentCaptor.forClass(Product.class);
        verify(products).save(captured.capture());
        assertThat(captured.getValue().getPurchaseCost()).isEqualByComparingTo("50.0000");
        assertThat(captured.getValue().getLatestPurchaseCost()).isEqualByComparingTo("50.0000");
        assertThat(captured.getValue().getAveragePurchaseCost()).isEqualByComparingTo("50.0000");
        assertThat(captured.getValue().getHsnCode()).isEqualTo("85340000");
        assertThat(captured.getValue().getIsActive()).isFalse();
        var mapping = ArgumentCaptor.forClass(VendorProductPrice.class);
        verify(prices).save(mapping.capture());
        assertThat(mapping.getValue().getVendorId()).isEqualTo(7L);
        assertThat(mapping.getValue().getProductId()).isEqualTo(9L);
        assertThat(mapping.getValue().getPiecesPerUnit()).isEqualTo(10);
        assertThat(mapping.getValue().getUnitPrice()).isEqualByComparingTo("500");
        verify(inventory).apply(captured.getValue(), 10, "OPENING_STOCK", "9", 1L);
    }

    @Test void rejectsSellingAtOrBelowPerPieceCost() throws Exception {
        when(security.getCurrentSub()).thenReturn("1");
        when(vendors.findById(7L)).thenReturn(Optional.of(new Vendor()));
        for (String price : List.of("50", "49.99")) {
            assertThatThrownBy(() -> service.createProduct(request(",\"price\":" + price)))
                    .hasMessageContaining("strictly above");
        }
        verify(products, never()).save(any());
    }

    @Test void activationRejectsIncompleteProduct() {
        when(security.getCurrentSub()).thenReturn("1");
        var product = new Product(); product.setProductId(1L); product.setIsActive(false);
        when(products.findById(1L)).thenReturn(Optional.of(product));
        assertThatThrownBy(() -> service.activateProduct(1L)).hasMessageContaining("required");
        assertThat(product.getIsActive()).isFalse();
    }
}
