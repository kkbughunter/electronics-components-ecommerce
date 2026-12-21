package com.astraval.ecommercebackend.modules.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import com.astraval.ecommercebackend.common.util.EmailUtil;
import com.astraval.ecommercebackend.modules.user.User;
import com.astraval.ecommercebackend.modules.user.UserRepository;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:order-shipment;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect", "spring.jpa.hibernate.ddl-auto=create-drop",
    "spring.sql.init.mode=never", "spring.jpa.defer-datasource-initialization=false", "r2.enabled=false",
    "jwt.secret=test-secret-key-test-secret-key-123456", "logging.level.org.hibernate.SQL=WARN"
})
@Transactional
class OrderShipmentApiTests {
    @Autowired WebApplicationContext context;
    @Autowired OrderRepository orders;
    @Autowired UserRepository users;
    @MockitoBean EmailUtil mail;
    MockMvc mvc;
    User customer;

    @BeforeEach void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        customer = new User(); customer.setEmail(UUID.randomUUID() + "@example.com"); customer.setPassword("test");
        customer = users.saveAndFlush(customer);
    }

    @Test void shippingAnOnlineOrderStoresCourierAndAwbForAdminAndCustomer() throws Exception {
        var order = order("ONLINE");
        String shipped = """
            {"status":"SHIPPED","expectedDeliveryDate":"2026-12-28","courier":"DELHIVERY","awbNumber":" 1234 5678 9012 "}
            """;
        update(order, shipped).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.courier").value("DELHIVERY"))
                .andExpect(jsonPath("$.data.courierName").value("Delhivery"))
                .andExpect(jsonPath("$.data.awbNumber").value("123456789012"))
                .andExpect(jsonPath("$.data.trackingUrl").value("https://www.delhivery.com/tracking"))
                .andExpect(jsonPath("$.data.tracking[-1].note").value("Shipped via Delhivery, AWB 123456789012"));

        // The customer sees the same shipment details on their order.
        mvc.perform(get("/api/orders/" + order.getOrderId()).with(user(customer.getUserId().toString()).roles("USER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.courierName").value("Delhivery"))
                .andExpect(jsonPath("$.data.awbNumber").value("123456789012"))
                .andExpect(jsonPath("$.data.trackingUrl").value("https://www.delhivery.com/tracking"));
        // The admin order list shows them too.
        mvc.perform(get("/api/orders/admin").param("page", "0").param("size", "50").with(user("1").roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[?(@.orderId == %d)].awbNumber".formatted(order.getOrderId())).value("123456789012"))
                .andExpect(jsonPath("$.data.content[?(@.orderId == %d)].courierName".formatted(order.getOrderId())).value("Delhivery"));

        // Later updates without courier details keep them; a correction replaces them and is logged.
        update(order, "{\"status\":\"OUT_FOR_DELIVERY\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.data.awbNumber").value("123456789012"))
                .andExpect(jsonPath("$.data.tracking[-1].note").value("Status updated to OUT_FOR_DELIVERY"));
        update(order, "{\"status\":\"OUT_FOR_DELIVERY\",\"note\":\"AWB corrected\",\"courier\":\"XPRESSBEES\",\"awbNumber\":\"xb-99887766\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.courierName").value("XpressBees"))
                .andExpect(jsonPath("$.data.awbNumber").value("XB-99887766"))
                .andExpect(jsonPath("$.data.trackingUrl").value("https://www.xpressbees.com/shipment/tracking"))
                .andExpect(jsonPath("$.data.tracking[-1].note").value("AWB corrected (Shipped via XpressBees, AWB XB-99887766)"));
        var stored = orders.findById(order.getOrderId()).orElseThrow();
        assertThat(stored.getCourier()).isEqualTo(Courier.XPRESSBEES);
        assertThat(stored.getAwbNumber()).isEqualTo("XB-99887766");
    }

    @Test void onlineOrdersNeedACourierAndValidAwbToShip() throws Exception {
        var order = order("ONLINE");
        update(order, "{\"status\":\"SHIPPED\",\"expectedDeliveryDate\":\"2026-12-28\"}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Select the courier and enter its AWB number when shipping an online order"));
        update(order, "{\"status\":\"SHIPPED\",\"expectedDeliveryDate\":\"2026-12-28\",\"courier\":\"ST_COURIER\"}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Select the courier and enter its AWB number together"));
        update(order, "{\"status\":\"SHIPPED\",\"expectedDeliveryDate\":\"2026-12-28\",\"courier\":\"ST_COURIER\",\"awbNumber\":\"12#4\"}").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("AWB number must be 4 to 40 letters, digits or hyphens"));
        assertThat(orders.findById(order.getOrderId()).orElseThrow().getStatus()).isEqualTo(OrderStatus.PACKED);
    }

    @Test void offlineSalesCanShipWithoutACourier() throws Exception {
        var order = order("BACKOFFICE");
        update(order, "{\"status\":\"SHIPPED\",\"expectedDeliveryDate\":\"2026-12-28\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.data.courier").doesNotExist())
                .andExpect(jsonPath("$.data.trackingUrl").doesNotExist());
    }

    @Test void customersCannotSetShipmentDetails() throws Exception {
        var order = order("ONLINE");
        mvc.perform(patch("/api/orders/admin/" + order.getOrderId() + "/status").with(user(customer.getUserId().toString()).roles("USER"))
                .contentType("application/json").content("{\"status\":\"PACKED\",\"courier\":\"DELHIVERY\",\"awbNumber\":\"12345\"}"))
                .andExpect(status().isForbidden());
    }

    private ResultActions update(Order order, String body) throws Exception {
        return mvc.perform(patch("/api/orders/admin/" + order.getOrderId() + "/status").with(user("1").roles("ADMIN"))
                .contentType("application/json").content(body));
    }

    private Order order(String source) {
        var order = new Order();
        order.setOrderNumber("S-" + UUID.randomUUID()); order.setUser(customer); order.setSource(source);
        order.setStatus(OrderStatus.PACKED); order.setPaymentStatus(PaymentStatus.PAID); order.setStockCommitted(true);
        order.setCreatedDt(LocalDateTime.now()); order.setTotalAmount(new BigDecimal("150"));
        return orders.saveAndFlush(order);
    }
}
