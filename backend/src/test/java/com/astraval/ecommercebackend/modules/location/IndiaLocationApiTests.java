package com.astraval.ecommercebackend.modules.location;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

/** With no CSC_API_KEY the endpoint must still serve the built-in list of 36 states, publicly. */
@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:location;MODE=PostgreSQL;DB_CLOSE_DELAY=-1","spring.datasource.driver-class-name=org.h2.Driver","spring.datasource.username=sa","spring.datasource.password=","spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect","spring.jpa.hibernate.ddl-auto=create-drop","spring.sql.init.mode=never","spring.jpa.defer-datasource-initialization=false","r2.enabled=false","jwt.secret=test-secret-key-test-secret-key-123456","csc.api.key="})
class IndiaLocationApiTests {
    @Autowired WebApplicationContext context;
    MockMvc mvc;

    @BeforeEach void setup() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @Test void indianStatesArePublicAndFallBackWithoutApiKey() throws Exception {
        mvc.perform(get("/api/locations/india/states"))
           .andExpect(status().isOk())
           .andExpect(jsonPath("$.data.length()").value(36))
           .andExpect(jsonPath("$.data").value(hasItem("Tamil Nadu")))
           .andExpect(jsonPath("$.data").value(hasItem("Delhi")))
           .andExpect(jsonPath("$.data").value(not(hasItem("Tamilnadu"))));
    }
}
