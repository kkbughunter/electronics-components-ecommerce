package com.astraval.ecommercebackend.modules.ourproduct;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.astraval.ecommercebackend.modules.product.Product;
import com.astraval.ecommercebackend.modules.product.ProductRepository;
import com.astraval.ecommercebackend.modules.upload.ImageProcessingStatus;
import com.astraval.ecommercebackend.modules.upload.Upload;
import com.astraval.ecommercebackend.modules.upload.UploadRepository;
import com.fasterxml.jackson.databind.ObjectMapper;

@SpringBootTest(properties = {"spring.datasource.url=jdbc:h2:mem:ourproducts;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect", "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.sql.init.mode=never", "spring.jpa.defer-datasource-initialization=false", "r2.enabled=false",
        "jwt.secret=test-secret-key-test-secret-key-123456"})
class OurProductApiTests {
    @Autowired WebApplicationContext context;
    @Autowired ProductRepository products;
    @Autowired UploadRepository uploads;
    MockMvc mvc;
    Long productId;
    String imageA;
    String imageB;

    @BeforeEach
    void setup() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        Product p = new Product();
        p.setName("Villpo Dev Board");
        p.setDescription("In-house board");
        p.setPrice(new BigDecimal("899"));
        p.setStockQuantity(5);
        productId = products.saveAndFlush(p).getProductId();
        imageA = image(productId.toString());
        imageB = image(productId.toString());
    }

    String image(String relatedId) {
        Upload u = new Upload();
        u.setFilename("board.webp");
        u.setStoredFilename("board.webp");
        u.setUploadedPath("test/source");
        u.setUploadType("PRODUCT_IMAGE");
        u.setRelatedId(relatedId);
        u.setCreatedBy("1");
        u.setProcessingStatus(ImageProcessingStatus.READY);
        u.setLargeObjectKey("test/large.webp");
        return uploads.saveAndFlush(u).getUploadId();
    }

    String body(boolean published, String extra) {
        return """
            {"productId":%d,"developedBy":"Asha, Ravi Kumar","about":"Built in our lab","mainImageId":"%s",
             "galleryImageIds":["%s","%s"],"youtubeUrl":"https://youtu.be/dQw4w9WgXcQ","videoOrientation":"VERTICAL",
             "displayOrder":1,"published":%s%s}
            """.formatted(productId, imageA, imageB, imageA, published, extra);
    }

    String create(boolean published) throws Exception {
        String response = mvc.perform(post("/api/admin/our-products").with(user("1").roles("SUPER_ADMIN"))
                .contentType(MediaType.APPLICATION_JSON).content(body(published, "")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return new ObjectMapper().readTree(response).path("data").path("id").asText();
    }

    @Test
    void publishedProductIsPublicWithOrderedGalleryAndDevelopers() throws Exception {
        create(true);
        mvc.perform(get("/api/our-products")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].productId").value(productId));
        mvc.perform(get("/api/our-products/" + productId)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.product.name").value("Villpo Dev Board"))
                .andExpect(jsonPath("$.data.developers[0]").value("Asha"))
                .andExpect(jsonPath("$.data.developers[1]").value("Ravi Kumar"))
                .andExpect(jsonPath("$.data.gallery[0].uploadId").value(imageB))
                .andExpect(jsonPath("$.data.gallery[1].uploadId").value(imageA))
                .andExpect(jsonPath("$.data.videoOrientation").value("VERTICAL"));
    }

    @Test
    void draftsAreHiddenUntilPublished() throws Exception {
        String id = create(false);
        mvc.perform(get("/api/our-products/" + productId)).andExpect(status().isNotFound());
        mvc.perform(patch("/api/admin/our-products/" + id + "/status").with(user("1").roles("SUPER_ADMIN"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"published\":true}")).andExpect(status().isOk());
        mvc.perform(get("/api/our-products/" + productId)).andExpect(status().isOk());
        Product p = products.findById(productId).orElseThrow();
        p.setIsActive(false);
        products.saveAndFlush(p);
        mvc.perform(get("/api/our-products/" + productId)).andExpect(status().isNotFound());
    }

    @Test
    void onlySuperAdminCanManage() throws Exception {
        for (String role : new String[] {"USER", "ADMIN"}) {
            mvc.perform(post("/api/admin/our-products").with(user("1").roles(role))
                    .contentType(MediaType.APPLICATION_JSON).content(body(false, ""))).andExpect(status().isForbidden());
        }
        String id = create(false);
        mvc.perform(delete("/api/admin/our-products/" + id).with(user("1").roles("USER"))).andExpect(status().isForbidden());
        mvc.perform(delete("/api/admin/our-products/" + id).with(user("1").roles("SUPER_ADMIN"))).andExpect(status().isOk());
    }

    @Test
    void rejectsInvalidInput() throws Exception {
        String foreign = image("999999");
        String admin = "SUPER_ADMIN";
        mvc.perform(post("/api/admin/our-products").with(user("1").roles(admin)).contentType(MediaType.APPLICATION_JSON)
                .content(body(false, "").replace(imageB, foreign))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/admin/our-products").with(user("1").roles(admin)).contentType(MediaType.APPLICATION_JSON)
                .content(body(false, "").replace("https://youtu.be/dQw4w9WgXcQ", "javascript:alert(1)"))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/admin/our-products").with(user("1").roles(admin)).contentType(MediaType.APPLICATION_JSON)
                .content(body(true, "").replace("Built in our lab", ""))).andExpect(status().isBadRequest());
        String id = create(false);
        mvc.perform(post("/api/admin/our-products").with(user("1").roles(admin)).contentType(MediaType.APPLICATION_JSON)
                .content(body(false, ""))).andExpect(status().isBadRequest());
        mvc.perform(put("/api/admin/our-products/" + id).with(user("1").roles(admin)).contentType(MediaType.APPLICATION_JSON)
                .content(body(false, "").replace("Asha, Ravi Kumar", "<script>"))).andExpect(status().isBadRequest());
    }
}
