package com.astraval.ecommercebackend.modules.coupon;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:coupon-api;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
    "spring.jpa.hibernate.ddl-auto=create-drop", "spring.sql.init.mode=never",
    "spring.jpa.defer-datasource-initialization=false", "r2.enabled=false",
    "jwt.secret=test-secret-key-test-secret-key-123456"
})
class CouponApiTests {
    @Autowired WebApplicationContext context;
    @Autowired CouponUsageRepository usages;
    @Autowired FreeDeliveryCouponRepository coupons;
    MockMvc mvc;

    @BeforeEach void clean() {
        usages.deleteAll(); coupons.deleteAll();
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @Test void onlySuperAdminCanManageCoupons() throws Exception {
        String body = """
            {"code":"ship-free","description":"Launch offer","enabled":true,
             "activeFrom":"2026-11-26T00:00:00Z","activeUntil":"2027-11-26T00:00:00Z",
             "minimumSubtotal":500,"globalUsageLimit":100,"perCustomerUsageLimit":1}
            """;
        mvc.perform(post("/api/admin/coupons").with(csrf()).with(user("1").roles("USER"))
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/coupons").with(csrf()).with(user("1").roles("ADMIN"))
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/coupons").with(csrf()).with(user("1").roles("SUPER_ADMIN"))
                .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.code").value("SHIP-FREE"));
        mvc.perform(get("/api/admin/coupons").with(user("1").roles("SUPER_ADMIN")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data[0].code").value("SHIP-FREE"));
    }
}
