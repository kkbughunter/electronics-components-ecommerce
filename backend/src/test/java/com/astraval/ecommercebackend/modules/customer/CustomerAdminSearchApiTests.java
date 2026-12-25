package com.astraval.ecommercebackend.modules.customer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.astraval.ecommercebackend.modules.user.User;
import com.astraval.ecommercebackend.modules.user.UserRepository;

@SpringBootTest(properties = {"spring.datasource.url=jdbc:h2:mem:customeradminsearch;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect", "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.sql.init.mode=never", "spring.jpa.defer-datasource-initialization=false", "r2.enabled=false",
        "jwt.secret=test-secret-key-test-secret-key-123456"})
class CustomerAdminSearchApiTests {
    @Autowired WebApplicationContext context;
    @Autowired CustomerRepository customers;
    @Autowired UserRepository users;
    MockMvc mvc;

    @BeforeEach
    void setup() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @Test
    void searchMatchesNamePhoneAndEmailAndNeedsTwoCharacters() throws Exception {
        String token = "srch" + UUID.randomUUID().toString().replace("-", "").substring(0, 8);
        String phone = "98" + UUID.randomUUID().toString().replaceAll("\\D", "").substring(0, 8);
        save(token + "@gmail.com", "Asha " + token, phone);

        mvc.perform(get("/api/customers/search").param("q", token).with(user("1").roles("SUPER_ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].firstName").value("Asha " + token));
        mvc.perform(get("/api/customers/search").param("q", token + "@gmail.com").with(user("1").roles("SUPER_ADMIN")))
                .andExpect(jsonPath("$.data.length()").value(1));
        mvc.perform(get("/api/customers/search").param("q", phone.substring(2, 8)).with(user("1").roles("SUPER_ADMIN")))
                .andExpect(jsonPath("$.data.length()").value(1));
        mvc.perform(get("/api/customers/search").param("q", "x").with(user("1").roles("SUPER_ADMIN")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void newUsersChartAlwaysReturnsTwelveMonthsAndCountsRecentCustomers() throws Exception {
        save(UUID.randomUUID() + "@gmail.com", "Chart Person", "9000000001");
        mvc.perform(get("/api/customers/analytics/new-users").with(user("1").roles("SUPER_ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.months.length()").value(12))
                .andExpect(jsonPath("$.data.total").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)));
    }

    private void save(String email, String name, String phone) {
        User u = new User();
        u.setEmail(email);
        u.setPassword("test");
        u.setPhoneNumber(phone);
        u = users.saveAndFlush(u);
        Customer c = new Customer();
        c.setUser(u);
        c.setFirstName(name);
        c.setIsActive(true);
        c.setCreatedAt(LocalDateTime.now());
        customers.saveAndFlush(c);
    }
}
