package com.astraval.ecommercebackend.modules.innovation;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import com.astraval.ecommercebackend.modules.product.*;
import com.astraval.ecommercebackend.modules.upload.*;
import java.math.BigDecimal;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:innovation;MODE=PostgreSQL;DB_CLOSE_DELAY=-1","spring.datasource.driver-class-name=org.h2.Driver","spring.datasource.username=sa","spring.datasource.password=","spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect","spring.jpa.hibernate.ddl-auto=create-drop","spring.sql.init.mode=never","spring.jpa.defer-datasource-initialization=false","r2.enabled=false","jwt.secret=test-secret-key-test-secret-key-123456"})
class InnovationApiTests {
    @Autowired WebApplicationContext context;
    @Autowired ProductRepository products;
    @Autowired UploadRepository uploads;
    MockMvc mvc;
    Long productId;
    String imageId;
    @BeforeEach void setup() {
        mvc=MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        Product p=new Product(); p.setName("Maker gadget"); p.setDescription("Useful device"); p.setPrice(new BigDecimal("1499")); p.setStockQuantity(3);
        productId=products.saveAndFlush(p).getProductId();
        Upload u=new Upload(); u.setFilename("gadget.webp");u.setStoredFilename("gadget.webp");u.setUploadedPath("test/source");u.setUploadType("PRODUCT_IMAGE");u.setRelatedId(productId.toString());u.setCreatedBy("1");u.setProcessingStatus(ImageProcessingStatus.READY);u.setLargeObjectKey("test/large.webp");
        imageId=uploads.saveAndFlush(u).getUploadId();
    }
    String body(String title) {return """
        {"productId":%d,"slug":"gadget-%d","content":{"schemaVersion":1,"title":"%s","summary":"A maker-built device","coverImageId":"%s","heroImageId":"%s","heroAlt":"Gadget","coverAlt":"Gadget","makerName":"A maker","makerBio":"Builds devices","permissionConfirmed":true,"sections":[],"topics":["IoT"],"featuredOrder":0}}
        """.formatted(productId,productId,title,imageId,imageId);}
    String create() throws Exception {
        String response=mvc.perform(post("/api/admin/innovation").with(user("1").roles("SUPER_ADMIN")).contentType(MediaType.APPLICATION_JSON).content(body("Original"))).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return new com.fasterxml.jackson.databind.ObjectMapper().readTree(response).path("data").path("id").asText();
    }
    @Test void themeColorSurvivesCreateUpdatePreviewAndPublication() throws Exception {
        String payload=body("Colored").replace("\"schemaVersion\":1", "\"schemaVersion\":1,\"themeColor\":\"#663399\"");
        String response=mvc.perform(post("/api/admin/innovation").with(user("1").roles("SUPER_ADMIN")).contentType(MediaType.APPLICATION_JSON).content(payload))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.data.content.themeColor").value("#663399")).andReturn().getResponse().getContentAsString();
        String id=new com.fasterxml.jackson.databind.ObjectMapper().readTree(response).path("data").path("id").asText();
        String updated=payload.replace("#663399", "#ff8800").replace("\"productId\"", "\"version\":0,\"productId\"");
        mvc.perform(put("/api/admin/innovation/"+id).with(user("1").roles("SUPER_ADMIN")).contentType(MediaType.APPLICATION_JSON).content(updated)).andExpect(status().isOk());
        mvc.perform(get("/api/admin/innovation/"+id+"/preview").with(user("1").roles("SUPER_ADMIN"))).andExpect(jsonPath("$.data.content.themeColor").value("#ff8800"));
        mvc.perform(post("/api/admin/innovation/"+id+"/publish").with(user("1").roles("SUPER_ADMIN")).contentType(MediaType.APPLICATION_JSON).content("{\"version\":1}")).andExpect(status().isOk());
        mvc.perform(get("/api/innovation/gadget-"+productId)).andExpect(jsonPath("$.data.content.themeColor").value("#ff8800"));
    }
    @Test void invalidThemeColorIsRejected() throws Exception {
        mvc.perform(post("/api/admin/innovation").with(user("1").roles("SUPER_ADMIN")).contentType(MediaType.APPLICATION_JSON)
            .content(body("Invalid color").replace("\"schemaVersion\":1", "\"schemaVersion\":1,\"themeColor\":\"not-a-color\""))).andExpect(status().isBadRequest());
    }
    @Test void publicBrowsingAndAdminPermissions() throws Exception {
        mvc.perform(get("/api/innovation")).andExpect(status().isOk());
        for(String role:new String[]{"USER","ADMIN"}) mvc.perform(post("/api/admin/innovation").with(user("1").roles(role)).contentType(MediaType.APPLICATION_JSON).content(body("No"))).andExpect(status().isForbidden());
        String id=create();
        mvc.perform(get("/api/admin/innovation/"+id+"/preview").with(user("1").roles("USER"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/innovation/gadget-"+productId)).andExpect(status().isNotFound());
        mvc.perform(get("/api/innovation/gadget-"+productId+"/share")).andExpect(status().isNotFound());
    }
    @Test void publishedSnapshotStaysStableAndCommerceStaysLive() throws Exception {
        String id=create();
        mvc.perform(post("/api/admin/innovation/"+id+"/publish").with(user("1").roles("SUPER_ADMIN")).contentType(MediaType.APPLICATION_JSON).content("{\"version\":0}")).andExpect(status().isOk());
        mvc.perform(get("/api/innovation/gadget-"+productId+"/share")).andExpect(status().isOk()).andExpect(content().string(org.hamcrest.Matchers.containsString("og:title")));
        String edited=body("Draft only").replace("\"productId\"", "\"version\":1,\"productId\"");
        mvc.perform(put("/api/admin/innovation/"+id).with(user("1").roles("SUPER_ADMIN")).contentType(MediaType.APPLICATION_JSON).content(edited)).andExpect(status().isOk());
        mvc.perform(get("/api/innovation/gadget-"+productId)).andExpect(status().isOk()).andExpect(jsonPath("$.data.content.title").value("Original")).andExpect(jsonPath("$.data.content.permissionConfirmed").doesNotExist());
        mvc.perform(put("/api/admin/innovation/"+id).with(user("1").roles("SUPER_ADMIN")).contentType(MediaType.APPLICATION_JSON).content(edited)).andExpect(status().isConflict());
        Product p=products.findById(productId).orElseThrow();p.setPrice(new BigDecimal("1999"));p.setStockQuantity(0);products.saveAndFlush(p);
        mvc.perform(get("/api/innovation/gadget-"+productId)).andExpect(status().isOk()).andExpect(jsonPath("$.data.product.price").value(1999)).andExpect(jsonPath("$.data.product.stockQuantity").value(0));
        mvc.perform(delete("/api/products/"+productId+"/images/"+imageId).with(user("1").roles("SUPER_ADMIN"))).andExpect(status().isBadRequest());
        p=products.findById(productId).orElseThrow();p.setIsActive(false);products.saveAndFlush(p);
        mvc.perform(get("/api/innovation/gadget-"+productId)).andExpect(status().isNotFound());
    }
    @Test void rejectsUnsafeLinksAndUnpublishHidesShowcase() throws Exception {
        mvc.perform(post("/api/admin/innovation").with(user("1").roles("SUPER_ADMIN")).contentType(MediaType.APPLICATION_JSON).content(body("Unsafe").replace("\"makerBio\"", "\"makerUrl\":\"javascript:alert(1)\",\"makerBio\""))).andExpect(status().isBadRequest());
        String id=create();
        mvc.perform(post("/api/admin/innovation/"+id+"/publish").with(user("1").roles("SUPER_ADMIN")).contentType(MediaType.APPLICATION_JSON).content("{\"version\":0}")).andExpect(status().isOk());
        mvc.perform(put("/api/admin/innovation/"+id).with(user("1").roles("SUPER_ADMIN")).contentType(MediaType.APPLICATION_JSON).content(body("Changed").replace("gadget-"+productId,"other-slug").replace("\"productId\"","\"version\":1,\"productId\""))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/admin/innovation/"+id+"/unpublish").with(user("1").roles("SUPER_ADMIN")).contentType(MediaType.APPLICATION_JSON).content("{\"version\":1}")).andExpect(status().isOk());
        mvc.perform(get("/api/innovation/gadget-"+productId)).andExpect(status().isNotFound());
        Assertions.assertTrue(products.findById(productId).orElseThrow().getIsActive());
    }
    @Test void reservedUrlsAreProtected() throws Exception {
        mvc.perform(post("/api/admin/innovation").with(user("1").roles("SUPER_ADMIN")).contentType(MediaType.APPLICATION_JSON).content(body("Reserved").replace("gadget-"+productId,"links"))).andExpect(status().isBadRequest());
    }
    @Test void processingMediaCannotBeDeleted() throws Exception {
        String id=create();
        Upload pending=new Upload();pending.setFilename("new.png");pending.setStoredFilename("source");pending.setUploadType("INNOVATION_IMAGE");pending.setRelatedId(id);pending.setUploadedPath("test/pending");pending.setCreatedBy("1");pending=uploads.saveAndFlush(pending);
        mvc.perform(delete("/api/admin/innovation/"+id+"/media/"+pending.getUploadId()).with(user("1").roles("SUPER_ADMIN"))).andExpect(status().isBadRequest());
        Assertions.assertTrue(uploads.existsById(pending.getUploadId()));
    }
    @Test void publishingRejectsPendingMediaAndWrongImageOwnership() throws Exception {
        Upload image=uploads.findById(imageId).orElseThrow();image.setProcessingStatus(ImageProcessingStatus.PENDING);uploads.saveAndFlush(image);
        String id=create();
        mvc.perform(post("/api/admin/innovation/"+id+"/publish").with(user("1").roles("SUPER_ADMIN")).contentType(MediaType.APPLICATION_JSON).content("{\"version\":0}")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/innovation/gadget-"+productId)).andExpect(status().isNotFound());
        Upload foreign=new Upload();foreign.setFilename("foreign.png");foreign.setStoredFilename("source");foreign.setUploadType("INNOVATION_IMAGE");foreign.setRelatedId("999999");foreign.setUploadedPath("test/foreign");foreign.setCreatedBy("1");foreign=uploads.saveAndFlush(foreign);
        String edited=body("Wrong image").replace(imageId,foreign.getUploadId()).replace("\"productId\"","\"version\":0,\"productId\"");
        mvc.perform(put("/api/admin/innovation/"+id).with(user("1").roles("SUPER_ADMIN")).contentType(MediaType.APPLICATION_JSON).content(edited)).andExpect(status().isBadRequest());
    }
}
