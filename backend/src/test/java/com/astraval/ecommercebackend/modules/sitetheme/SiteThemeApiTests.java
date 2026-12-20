package com.astraval.ecommercebackend.modules.sitetheme;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.ZoneId;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:sitetheme;MODE=PostgreSQL;DB_CLOSE_DELAY=-1","spring.datasource.driver-class-name=org.h2.Driver","spring.datasource.username=sa","spring.datasource.password=","spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect","spring.jpa.hibernate.ddl-auto=create-drop","spring.sql.init.mode=never","spring.jpa.defer-datasource-initialization=false","r2.enabled=false","jwt.secret=test-secret-key-test-secret-key-123456"})
class SiteThemeApiTests {
    @Autowired WebApplicationContext context;
    @Autowired SiteThemeSettingRepository settings;
    MockMvc mvc;
    final LocalDate today = LocalDate.now(ZoneId.of("Asia/Kolkata"));

    @BeforeEach void setup() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        settings.deleteAll();
    }

    void save(String body) throws Exception {
        mvc.perform(put("/api/admin/site-theme").with(user("1").roles("SUPER_ADMIN")).contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isOk());
    }

    @Test void storeShowsTheDefaultThemeUntilOneIsChosen() throws Exception {
        mvc.perform(get("/api/site-theme")).andExpect(status().isOk()).andExpect(jsonPath("$.data.theme").value("default"));
        mvc.perform(get("/api/admin/site-theme").with(user("1").roles("SUPER_ADMIN")))
            .andExpect(jsonPath("$.data.theme").value("default")).andExpect(jsonPath("$.data.activeTheme").value("default"));
    }

    @Test void superAdminSwitchesThemeOnAndBackToDefault() throws Exception {
        save("{\"theme\":\"christmas\",\"endsOn\":\"" + today.plusDays(6) + "\"}");
        mvc.perform(get("/api/site-theme")).andExpect(jsonPath("$.data.theme").value("christmas"))
            .andExpect(jsonPath("$.data.endsOn").value(today.plusDays(6).toString()));

        save("{\"theme\":\"default\",\"endsOn\":\"" + today.plusDays(6) + "\"}");
        mvc.perform(get("/api/site-theme")).andExpect(jsonPath("$.data.theme").value("default")).andExpect(jsonPath("$.data.endsOn").doesNotExist());
        mvc.perform(get("/api/admin/site-theme").with(user("1").roles("SUPER_ADMIN"))).andExpect(jsonPath("$.data.endsOn").doesNotExist());
    }

    @Test void themeWithoutEndDateStaysOnAndOneEndingTodayStillShows() throws Exception {
        save("{\"theme\":\"christmas\"}");
        mvc.perform(get("/api/site-theme")).andExpect(jsonPath("$.data.theme").value("christmas"));
        save("{\"theme\":\"Christmas\",\"endsOn\":\"" + today + "\"}");
        mvc.perform(get("/api/site-theme")).andExpect(jsonPath("$.data.theme").value("christmas"));
    }

    @Test void storeReturnsToDefaultAfterTheEndDate() throws Exception {
        SiteThemeSetting setting = new SiteThemeSetting();
        setting.setThemeKey("christmas");
        setting.setEndsOn(today.minusDays(1));
        settings.saveAndFlush(setting);

        mvc.perform(get("/api/site-theme")).andExpect(jsonPath("$.data.theme").value("default"));
        mvc.perform(get("/api/admin/site-theme").with(user("1").roles("SUPER_ADMIN")))
            .andExpect(jsonPath("$.data.theme").value("christmas"))
            .andExpect(jsonPath("$.data.activeTheme").value("default"))
            .andExpect(jsonPath("$.data.expired").value(true));
    }

    @Test void rejectsPastEndDatesAndMalformedThemes() throws Exception {
        for (String body : new String[]{
                "{\"theme\":\"christmas\",\"endsOn\":\"" + today.minusDays(1) + "\"}",
                "{\"theme\":\"\"}",
                "{\"theme\":\"x mas\"}",
                "{\"theme\":\"</style><script>\"}"}) {
            mvc.perform(put("/api/admin/site-theme").with(user("1").roles("SUPER_ADMIN")).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
        }
        mvc.perform(get("/api/site-theme")).andExpect(jsonPath("$.data.theme").value("default"));
    }

    @Test void onlySuperAdminsCanReadOrChangeTheSetting() throws Exception {
        for (String role : new String[]{"USER", "ADMIN"}) {
            mvc.perform(get("/api/admin/site-theme").with(user("1").roles(role))).andExpect(status().isForbidden());
            mvc.perform(put("/api/admin/site-theme").with(user("1").roles(role)).contentType(MediaType.APPLICATION_JSON).content("{\"theme\":\"christmas\"}"))
                .andExpect(status().isForbidden());
        }
        mvc.perform(put("/api/admin/site-theme").contentType(MediaType.APPLICATION_JSON).content("{\"theme\":\"christmas\"}")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/site-theme")).andExpect(jsonPath("$.data.theme").value("default"));
    }
}
