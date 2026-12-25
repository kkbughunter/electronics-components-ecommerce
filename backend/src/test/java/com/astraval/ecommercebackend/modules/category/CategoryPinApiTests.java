package com.astraval.ecommercebackend.modules.category;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

@SpringBootTest(properties = {"spring.datasource.url=jdbc:h2:mem:categorypins;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect", "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.sql.init.mode=never", "spring.jpa.defer-datasource-initialization=false", "r2.enabled=false",
        "jwt.secret=test-secret-key-test-secret-key-123456"})
class CategoryPinApiTests {
    @Autowired WebApplicationContext context;
    @Autowired CategoryRepository categories;
    final ObjectMapper json = new ObjectMapper();
    MockMvc mvc;

    @BeforeEach
    void setup() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @Test
    void pinnedCategoriesLeadTheListInPinOrderAndUnpinningRestoresNameOrder() throws Exception {
        String prefix = "Pin" + UUID.randomUUID().toString().substring(0, 6);
        int alpha = save(prefix + " Alpha");
        int beta = save(prefix + " Beta");
        int gamma = save(prefix + " Gamma");

        pin(gamma, beta);
        JsonNode list = list();
        assertThat(index(list, gamma)).isLessThan(index(list, beta));
        assertThat(index(list, beta)).isLessThan(index(list, alpha));
        assertThat(list.findValuesAsText("categoryName").indexOf(prefix + " Gamma")).isLessThan(list.findValuesAsText("categoryName").indexOf(prefix + " Alpha"));

        pin(beta);
        list = list();
        assertThat(index(list, beta)).isLessThan(index(list, alpha));
        assertThat(categories.findById(gamma).orElseThrow().getPinOrder()).isNull();
    }

    @Test
    void duplicateOrUnknownIdsAreRejected() throws Exception {
        int id = save("Dup" + UUID.randomUUID().toString().substring(0, 6));
        mvc.perform(put("/api/categories/pins").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryIds\":[" + id + "," + id + "]}").with(user("1").roles("SUPER_ADMIN")))
                .andExpect(status().isBadRequest());
        mvc.perform(put("/api/categories/pins").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryIds\":[999999]}").with(user("1").roles("SUPER_ADMIN")))
                .andExpect(status().isBadRequest());
    }

    private void pin(int... ids) throws Exception {
        StringBuilder body = new StringBuilder("{\"categoryIds\":[");
        for (int i = 0; i < ids.length; i++) body.append(i > 0 ? "," : "").append(ids[i]);
        body.append("]}");
        mvc.perform(put("/api/categories/pins").contentType(MediaType.APPLICATION_JSON).content(body.toString())
                        .with(user("1").roles("SUPER_ADMIN")))
                .andExpect(status().isOk());
    }

    private JsonNode list() throws Exception {
        String body = mvc.perform(get("/api/categories")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readTree(body).path("data");
    }

    private int index(JsonNode list, int categoryId) {
        for (int i = 0; i < list.size(); i++) {
            if (list.get(i).path("categoryId").asInt() == categoryId) return i;
        }
        throw new AssertionError("category missing from list: " + categoryId);
    }

    private int save(String name) {
        Category c = new Category();
        c.setCategoryName(name);
        return categories.saveAndFlush(c).getCategoryId();
    }
}
