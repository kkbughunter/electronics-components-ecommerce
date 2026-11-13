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

    @Test @WithMockUser(username = "1", roles = "SUPER_ADMIN")
    void importsCreatesAndUpdatesAndExportsAllFields() {
        var result = transfer.importProducts(List.of(new ProductImportRow(null, product("CSV board", null, false))));
        assertThat(result.created()).isEqualTo(1);
        var row = transfer.exportProducts().stream().filter(item -> item.product().name().equals("CSV board")).findFirst().orElseThrow();
        assertThat(row.product().isActive()).isFalse();
        assertThat(row.product().price()).isEqualByComparingTo("125.50");
        assertThat(row.product().description()).isEqualTo("Line one\nLine two");
        var updated = transfer.importProducts(List.of(new ProductImportRow(row.productId(), product("Updated board", null, true))));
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

    private CreateProductRequest product(String name, Integer category, boolean active) {
        return new CreateProductRequest(name, "Line one\nLine two", new BigDecimal("125.50"), new BigDecimal("150.00"),
                new BigDecimal("18"), 12, new BigDecimal("5"), new BigDecimal("3"), new BigDecimal("0.025"),
                null, ProductTag.TRENDING_PRODUCTS, category, active);
    }
}
