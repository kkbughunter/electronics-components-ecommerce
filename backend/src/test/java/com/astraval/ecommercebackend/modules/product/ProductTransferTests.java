package com.astraval.ecommercebackend.modules.product;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.modules.product.dto.CreateProductRequest;
import com.astraval.ecommercebackend.modules.product.dto.ProductImportRow;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:product-transfer;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect", "spring.jpa.hibernate.ddl-auto=create-drop", "spring.sql.init.mode=never",
    "spring.jpa.defer-datasource-initialization=false", "r2.enabled=false",
    "jwt.secret=test-secret-key-test-secret-key-123456"
})
class ProductTransferTests {
    @Autowired ProductTransferService transfer;
    @Autowired ProductRepository products;
    @Autowired WebApplicationContext context;
    @Autowired com.astraval.ecommercebackend.modules.backoffice.vendor.VendorRepository vendors;
    @Autowired com.astraval.ecommercebackend.modules.category.CategoryRepository categories;
    @Autowired com.astraval.ecommercebackend.modules.upload.UploadRepository uploads;
    private Long vendorId;
    private Integer categoryId;
    @org.junit.jupiter.api.BeforeEach void setupSupplier() {
        var vendor = new com.astraval.ecommercebackend.modules.backoffice.vendor.Vendor(); vendor.setName("CSV supplier");
        vendorId = vendors.save(vendor).getId();
        var category = new com.astraval.ecommercebackend.modules.category.Category(); category.setCategoryName("Boards");
        categoryId = categories.save(category).getCategoryId();
    }

    @Test @WithMockUser(username = "1", roles = "SUPER_ADMIN")
    void importsCreatesAndUpdatesAndExportsAllFields() {
        var result = transfer.importProducts(List.of(new ProductImportRow(null, product("CSV board", null, false))));
        assertThat(result.created()).isEqualTo(1);
        var row = transfer.exportProducts().stream().filter(item -> item.product().name().equals("CSV board")).findFirst().orElseThrow();
        assertThat(row.product().isActive()).isFalse();
        assertThat(row.product().price()).isEqualByComparingTo("125.50");
        assertThat(row.product().description()).isEqualTo("Line one\nLine two");
        var image = new com.astraval.ecommercebackend.modules.upload.Upload();
        image.setFilename("board.png"); image.setStoredFilename("board.png"); image.setUploadedPath("board.png");
        image.setUploadType("PRODUCT_IMAGE"); image.setRelatedId(row.productId().toString()); image.setCreatedBy("1");
        var savedImage = uploads.save(image);
        var beforeActivation = products.findById(row.productId()).orElseThrow();
        beforeActivation.setMainImageUploadId(savedImage.getUploadId()); products.save(beforeActivation);
        var updatedData = product("Updated board", null, true);
        updatedData = new CreateProductRequest(updatedData.name(), updatedData.description(), updatedData.price(), updatedData.maxPrice(),
                updatedData.gstPercentage(), updatedData.stockQuantity(), updatedData.widthCm(), updatedData.heightCm(), updatedData.weightKg(),
                savedImage.getUploadId(), updatedData.productTag(), updatedData.categoryId(), true);
        var updated = transfer.importProducts(List.of(new ProductImportRow(row.productId(), updatedData)));
        assertThat(updated.updated()).isEqualTo(1);
        var saved = products.findById(row.productId()).orElseThrow();
        assertThat(saved.getName()).isEqualTo("Updated board");
        assertThat(saved.getIsActive()).isTrue();
    }

    @Test @WithMockUser(username = "1", roles = "SUPER_ADMIN")
    void invalidLaterRowRollsBackWholeBatchWithRowNumber() {
        long before = products.count();
        assertThatThrownBy(() -> transfer.importProducts(List.of(
            new ProductImportRow(null, product("Should roll back", null, true)),
            new ProductImportRow(null, product("Bad category", Integer.MAX_VALUE, true)))))
            .isInstanceOf(BadRequestException.class).hasMessageContaining("CSV row 3");
        assertThat(products.count()).isEqualTo(before);
    }

    @Test @WithMockUser(username = "1", roles = "SUPER_ADMIN")
    void rejectsDuplicateIdsAndInvalidFields() {
        var row = new ProductImportRow(1L, product("Duplicate", null, true));
        assertThatThrownBy(() -> transfer.importProducts(List.of(row, row))).hasMessageContaining("Duplicate");
        assertThatThrownBy(() -> transfer.importProducts(List.of(new ProductImportRow(null, product("", null, true)))))
            .hasMessageContaining("CSV row 2").hasMessageContaining("name");
    }

    @Test void onlySuperAdminsCanTransferProducts() throws Exception {
        var mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        for (String role : List.of("USER", "ADMIN")) {
            mvc.perform(get("/api/products/export").with(user("1").roles(role))).andExpect(status().isForbidden());
            mvc.perform(post("/api/products/import").with(user("1").roles(role))
                .contentType("application/json").content("{\"rows\":[]}")).andExpect(status().isForbidden());
        }
        mvc.perform(get("/api/products/export").with(user("1").roles("SUPER_ADMIN"))).andExpect(status().isOk());
    }

    @Test void creationVendorLookupExposesOnlyActiveIdsAndNamesToStaff() throws Exception {
        var inactive = new com.astraval.ecommercebackend.modules.backoffice.vendor.Vendor();
        inactive.setName("Inactive supplier"); inactive.setActive(false); vendors.save(inactive);
        var mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        for (String role : List.of("ADMIN", "SUPER_ADMIN")) {
            mvc.perform(get("/api/products/creation-vendors").with(user("1").roles(role)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[*].name", org.hamcrest.Matchers.not(org.hamcrest.Matchers.hasItem("Inactive supplier"))))
                .andExpect(jsonPath("$.data[0].email").doesNotExist())
                .andExpect(jsonPath("$.data[0].gstin").doesNotExist());
        }
        mvc.perform(get("/api/products/creation-vendors").with(user("1").roles("USER"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/vendors").with(user("1").roles("ADMIN"))).andExpect(status().isForbidden());
    }

    private CreateProductRequest product(String name, Integer category, boolean active) {
        return new CreateProductRequest(name, "Line one\nLine two", new BigDecimal("125.50"), new BigDecimal("150.00"),
                new BigDecimal("18"), 12, new BigDecimal("5"), new BigDecimal("3"), new BigDecimal("0.025"),
                null, ProductTag.TRENDING_PRODUCTS, category == null ? categoryId : category, active,
                "85340000", vendorId, "Supplier board", "BOX", 10, new BigDecimal("500"));
    }
}
