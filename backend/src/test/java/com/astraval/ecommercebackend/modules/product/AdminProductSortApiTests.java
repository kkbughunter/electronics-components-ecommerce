package com.astraval.ecommercebackend.modules.product;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

@SpringBootTest(properties = {"spring.datasource.url=jdbc:h2:mem:adminproductsort;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect", "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.sql.init.mode=never", "spring.jpa.defer-datasource-initialization=false", "r2.enabled=false",
        "jwt.secret=test-secret-key-test-secret-key-123456"})
class AdminProductSortApiTests {
    @Autowired WebApplicationContext context;
    @Autowired ProductRepository products;
    final ObjectMapper json = new ObjectMapper();
    MockMvc mvc;

    @BeforeEach
    void setup() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @Test
    void adminListSortsByStockPriceAndGstAcrossTheWholeResult() throws Exception {
        String token = "sortprobe" + UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        save(token + "a", "300", 5, "18");
        save(token + "b", "100", 50, "5");
        save(token + "c", "200", 20, "12");

        assertThat(names(token, "stock_asc")).containsExactly(token + "a", token + "c", token + "b");
        assertThat(names(token, "stock_desc")).containsExactly(token + "b", token + "c", token + "a");
        assertThat(names(token, "price_asc")).containsExactly(token + "b", token + "c", token + "a");
        assertThat(names(token, "price_desc")).containsExactly(token + "a", token + "c", token + "b");
        assertThat(names(token, "gst_asc")).containsExactly(token + "b", token + "c", token + "a");
        assertThat(names(token, "gst_desc")).containsExactly(token + "a", token + "c", token + "b");
    }

    @Test
    void adminListFiltersByStatusStockPriceGstAndTag() throws Exception {
        String token = "filterprobe" + UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        save(token + "a", "300", 5, "18");
        save(token + "b", "100", 0, "5", false, "FLASH_SALES");
        save(token + "c", "200", 50, "18");

        assertThat(filtered(token, "status=ACTIVE")).containsExactlyInAnyOrder(token + "a", token + "c");
        assertThat(filtered(token, "status=INACTIVE")).containsExactly(token + "b");
        assertThat(filtered(token, "stock=OUT")).containsExactly(token + "b");
        assertThat(filtered(token, "stock=LOW")).containsExactly(token + "a");
        assertThat(filtered(token, "stock=IN")).containsExactlyInAnyOrder(token + "a", token + "c");
        assertThat(filtered(token, "minPrice=150&maxPrice=350")).containsExactlyInAnyOrder(token + "a", token + "c");
        assertThat(filtered(token, "gst=18")).containsExactlyInAnyOrder(token + "a", token + "c");
        assertThat(filtered(token, "tag=FLASH_SALES")).containsExactly(token + "b");
        assertThat(filtered(token, "tag=NONE")).containsExactlyInAnyOrder(token + "a", token + "c");
        assertThat(filtered(token, "status=ACTIVE&stock=IN&minPrice=250")).containsExactly(token + "a");
        assertThat(filtered(token, "status=ALL")).hasSize(3);
    }

    @Test
    void invalidFiltersAreRejected() throws Exception {
        mvc.perform(get("/api/products").param("status", "SOLD").with(user("1").roles("SUPER_ADMIN")))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/products").param("minPrice", "500").param("maxPrice", "100").with(user("1").roles("SUPER_ADMIN")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void unknownSortIsRejected() throws Exception {
        mvc.perform(get("/api/products").param("sort", "name_desc").with(user("1").roles("SUPER_ADMIN")))
                .andExpect(status().isBadRequest());
    }

    private java.util.List<String> filtered(String q, String query) throws Exception {
        String body = mvc.perform(get("/api/products?q=" + q + "&" + query).with(user("1").roles("SUPER_ADMIN")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        var result = new java.util.ArrayList<String>();
        json.readTree(body).path("data").path("content").forEach(node -> result.add(node.path("name").asText()));
        return result;
    }

    private java.util.List<String> names(String q, String sort) throws Exception {
        String body = mvc.perform(get("/api/products").param("q", q).param("sort", sort).with(user("1").roles("SUPER_ADMIN")))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        JsonNode content = json.readTree(body).path("data").path("content");
        var result = new java.util.ArrayList<String>();
        content.forEach(node -> result.add(node.path("name").asText()));
        return result;
    }

    private void save(String name, String price, int stock, String gst) {
        save(name, price, stock, gst, true, null);
    }

    private void save(String name, String price, int stock, String gst, boolean active, String tag) {
        Product p = new Product();
        p.setName(name);
        p.setPrice(new BigDecimal(price));
        p.setGstPercentage(new BigDecimal(gst));
        p.setHsnCode("8542");
        p.setStockQuantity(stock);
        p.setIsActive(active);
        if (tag != null) p.setProductTag(ProductTag.valueOf(tag));
        products.saveAndFlush(p);
    }
}
