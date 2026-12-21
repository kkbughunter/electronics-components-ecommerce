package com.astraval.ecommercebackend.modules.backoffice;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import com.astraval.ecommercebackend.common.util.EmailUtil;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:delivery-charges;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect", "spring.jpa.hibernate.ddl-auto=create-drop",
    "spring.sql.init.mode=never", "spring.jpa.defer-datasource-initialization=false", "r2.enabled=false",
    "jwt.secret=test-secret-key-test-secret-key-123456", "logging.level.org.hibernate.SQL=WARN"
})
@Transactional
class DeliveryChargesApiTests {
    private static final String PATH = "/api/admin/delivery-charges";
    @Autowired WebApplicationContext context;
    @MockitoBean EmailUtil mail;
    MockMvc mvc;

    @BeforeEach void setUp() { mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build(); }

    @Test void startsWithTamilNaduAtSixtyFiveAndOtherStatesAtEightyFive() throws Exception {
        mvc.perform(get(PATH).with(user("1").roles("SUPER_ADMIN"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.defaultCharge").value(85.0))
                .andExpect(jsonPath("$.data.maxOrderWeightKg").value(3.0))
                .andExpect(jsonPath("$.data.stateCharges.length()").value(1))
                .andExpect(jsonPath("$.data.stateCharges[0].stateCode").value("33"))
                .andExpect(jsonPath("$.data.stateCharges[0].stateName").value("Tamil Nadu"))
                .andExpect(jsonPath("$.data.stateCharges[0].amount").value(65.0));
    }

    @Test void onlySuperAdminsCanReadOrChangeDeliveryCharges() throws Exception {
        String body = "{\"defaultCharge\":1,\"maxOrderWeightKg\":3,\"stateCharges\":[]}";
        mvc.perform(get(PATH).with(user("1").roles("ADMIN"))).andExpect(status().isForbidden());
        mvc.perform(put(PATH).with(user("1").roles("ADMIN")).contentType("application/json").content(body)).andExpect(status().isForbidden());
        mvc.perform(put(PATH).with(user("1").roles("USER")).contentType("application/json").content(body)).andExpect(status().isForbidden());
    }

    @Test void superAdminSavesStandardAndStateCharges() throws Exception {
        String body = """
            {"defaultCharge":90,"maxOrderWeightKg":5,"stateCharges":[
              {"stateCode":"33","amount":60},{"stateCode":"32","amount":75}]}
            """;
        mvc.perform(put(PATH).with(user("1").roles("SUPER_ADMIN")).contentType("application/json").content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.defaultCharge").value(90.0))
                .andExpect(jsonPath("$.data.stateCharges[0].stateName").value("Kerala"))
                .andExpect(jsonPath("$.data.stateCharges[1].stateName").value("Tamil Nadu"));
        mvc.perform(get(PATH).with(user("1").roles("SUPER_ADMIN"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.maxOrderWeightKg").value(5.0))
                .andExpect(jsonPath("$.data.stateCharges[1].amount").value(60.0));
    }

    @Test void invalidSettingsAreRejectedWithAReason() throws Exception {
        String body = """
            {"defaultCharge":85,"maxOrderWeightKg":3,"stateCharges":[
              {"stateCode":"33","amount":60},{"stateCode":"33","amount":65}]}
            """;
        mvc.perform(put(PATH).with(user("1").roles("SUPER_ADMIN")).contentType("application/json").content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Tamil Nadu is listed more than once"));
    }
}
