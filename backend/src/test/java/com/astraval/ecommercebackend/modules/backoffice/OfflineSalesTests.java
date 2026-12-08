package com.astraval.ecommercebackend.modules.backoffice;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.math.BigDecimal;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import com.astraval.ecommercebackend.common.util.EmailUtil;
import com.astraval.ecommercebackend.modules.order.*;
import com.astraval.ecommercebackend.modules.product.*;
import com.fasterxml.jackson.databind.ObjectMapper;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:offline-sales;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect", "spring.jpa.hibernate.ddl-auto=create-drop",
    "spring.sql.init.mode=never", "spring.jpa.defer-datasource-initialization=false", "r2.enabled=false",
    "jwt.secret=test-secret-key-test-secret-key-123456", "logging.level.org.hibernate.SQL=WARN"
})
@Transactional
class OfflineSalesTests {
    @Autowired WebApplicationContext context;
    @Autowired ProductRepository products;
    @Autowired OrderRepository orders;
    @Autowired ObjectMapper json;
    @MockitoBean EmailUtil mail;

    @ParameterizedTest @ValueSource(strings = {"ADMIN", "SUPER_ADMIN"})
    void staffCanCreateCustomerAndOfflineOrderVisibleInSharedOrdersWithoutDoubleDeduction(String role) throws Exception {
        var mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        var product = new Product(); product.setName("Store Arduino"); product.setPrice(new BigDecimal("100"));
        product.setPurchaseCost(new BigDecimal("10")); product.setStockQuantity(10); products.saveAndFlush(product);
        String buyer = """
            {"firstName":"Local","lastName":"Buyer","customerType":"LOCAL","phone":"9876543210",
             "address":"12 Market Road","stateCode":"33","active":true}
            """;
        var customerResponse = mvc.perform(post("/api/backoffice/customers").with(user("1").roles(role))
                .contentType("application/json").content(buyer)).andExpect(status().isOk()).andReturn();
        long customerId = json.readTree(customerResponse.getResponse().getContentAsString()).path("data").path("id").asLong();
        String request = """
            {"requestKey":"%s","customerId":%d,"items":[{"productId":%d,"quantity":2,"unitPrice":100}],"discount":0}
            """.formatted(UUID.randomUUID(), customerId, product.getProductId());
        mvc.perform(post("/api/backoffice/orders/preview").with(user("1").roles(role))
                .contentType("application/json").content(request)).andExpect(status().isOk());
        assertThat(products.findById(product.getProductId()).orElseThrow().getStockQuantity()).isEqualTo(10);
        var created = mvc.perform(post("/api/backoffice/orders").with(user("1").roles(role))
                .contentType("application/json").content(request)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.source").value("BACKOFFICE"))
                .andExpect(jsonPath("$.data.paymentStatus").value("PENDING"))
                .andExpect(jsonPath("$.data.buyerAddress").value("12 Market Road")).andReturn();
        var data = json.readTree(created.getResponse().getContentAsString()).path("data");
        long id = data.path("orderId").asLong();
        assertThat(data.path("orderNumber").asText()).isEqualTo("ORD-%08d".formatted(id));
        mvc.perform(post("/api/backoffice/orders").with(user("1").roles(role))
                .contentType("application/json").content(request)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.orderId").value(id));
        assertThat(products.findById(product.getProductId()).orElseThrow().getStockQuantity()).isEqualTo(8);
        mvc.perform(get("/api/admin/orders").with(user("1").roles(role)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(1))
                .andExpect(jsonPath("$.data.content[0].orderId").value(id))
                .andExpect(jsonPath("$.data.content[0].customerFirstName").value("Local Buyer"))
                .andExpect(jsonPath("$.data.content[0].customerId").value(customerId));
    }

    @Test void sourceFilterAppliesBeforePaginationAndIncludesLegacyOnlineOrders() throws Exception {
        var mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        for (String source : new String[] {"BACKOFFICE", "BACKOFFICE", "ONLINE", null}) {
            var order = new Order(); order.setOrderNumber("T-" + UUID.randomUUID()); order.setSource(source);
            orders.saveAndFlush(order);
        }
        for (String path : new String[] {"/api/admin/orders", "/api/orders/admin"}) {
            mvc.perform(get(path).param("source", "BACKOFFICE").param("size", "1").param("page", "1").with(user("1").roles("ADMIN")))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(2))
                    .andExpect(jsonPath("$.data.totalPages").value(2))
                    .andExpect(jsonPath("$.data.content[0].source").value("BACKOFFICE"));
            mvc.perform(get(path).param("source", "ONLINE").with(user("1").roles("SUPER_ADMIN")))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.totalElements").value(2));
        }
        mvc.perform(get("/api/admin/orders").param("source", "INVALID").with(user("1").roles("ADMIN")))
                .andExpect(status().isBadRequest());
    }

    @Test void websiteCustomerCannotCreateLocalCustomersOrOrders() throws Exception {
        var mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        for (String path : new String[] {"/api/backoffice/customers", "/api/backoffice/orders", "/api/backoffice/orders/preview"}) {
            String body = path.endsWith("customers")
                    ? "{\"firstName\":\"Local\",\"customerType\":\"LOCAL\",\"phone\":\"9876543210\",\"address\":\"Market Road\",\"stateCode\":\"33\",\"active\":true}"
                    : "{\"requestKey\":\"unauthorized\",\"customerId\":1,\"items\":[{\"productId\":1,\"quantity\":1,\"unitPrice\":100}],\"discount\":0}";
            mvc.perform(post(path).with(user("2").roles("USER")).contentType("application/json").content(body))
                    .andExpect(status().isForbidden());
        }
    }
}
