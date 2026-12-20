package com.astraval.ecommercebackend.modules.seo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.astraval.ecommercebackend.common.util.Slugs;
import com.astraval.ecommercebackend.modules.category.Category;
import com.astraval.ecommercebackend.modules.category.CategoryRepository;
import com.astraval.ecommercebackend.modules.product.Product;
import com.astraval.ecommercebackend.modules.product.ProductRepository;
import com.astraval.ecommercebackend.modules.upload.ImageProcessingStatus;
import com.astraval.ecommercebackend.modules.upload.Upload;
import com.astraval.ecommercebackend.modules.upload.UploadRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

@SpringBootTest(properties = {"spring.datasource.url=jdbc:h2:mem:seo;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect", "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.sql.init.mode=never", "spring.jpa.defer-datasource-initialization=false", "r2.enabled=false",
        "r2.public-url=https://img.test", "frontend.url=https://villpo.com/",
        "jwt.secret=test-secret-key-test-secret-key-123456"})
class SeoApiTests {
    static final String SITE = "https://villpo.com";
    final ObjectMapper json = new ObjectMapper();

    @Autowired WebApplicationContext context;
    @Autowired ProductRepository products;
    @Autowired CategoryRepository categories;
    @Autowired UploadRepository uploads;
    MockMvc mvc;
    Category category;

    @BeforeEach
    void setup() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        Category c = new Category();
        c.setCategoryName("Sensors " + UUID.randomUUID());
        category = categories.saveAndFlush(c);
    }

    String image(Object relatedId, String key) {
        Upload u = new Upload();
        u.setFilename(key + ".webp");
        u.setStoredFilename(key + ".webp");
        u.setUploadedPath("test/source");
        u.setUploadType("PRODUCT_IMAGE");
        u.setRelatedId(String.valueOf(relatedId));
        u.setCreatedBy("1");
        u.setProcessingStatus(ImageProcessingStatus.READY);
        u.setLargeObjectKey(key + "/large-1600.webp");
        return uploads.saveAndFlush(u).getUploadId();
    }

    Product catalogProduct(String name, boolean active) {
        Product p = new Product();
        p.setName(name);
        p.setDescription("**Detects** flame\n- 3.3V to 5V");
        p.setPrice(new BigDecimal("39.00"));
        p.setMaxPrice(new BigDecimal("49.00"));
        p.setGstPercentage(new BigDecimal("18"));
        p.setStockQuantity(4);
        p.setWeightKg(new BigDecimal("0.020"));
        p.setCategory(category);
        p.setIsActive(active);
        p.setCreatedDt(LocalDateTime.now());
        p = products.saveAndFlush(p);
        p.setMainImageUploadId(image(p.getProductId(), "flame-" + p.getProductId()));
        return products.saveAndFlush(p);
    }

    /** A published in-house product with Color = Black (₹899, default) and Red (₹949, with its own photo). */
    JsonNode inHouseProduct(String name) throws Exception {
        String body = """
            {"name":"%s","categoryId":%d,"gstPercentage":18,"hsnCode":"9405","weightKg":0.25,"optionNames":["Color"],
             "variants":[{"values":["Black"],"price":899,"maxPrice":999,"manufacturingCost":400,"stockQuantity":5},
                         {"values":["Red"],"price":949,"manufacturingCost":400,"stockQuantity":3}],
             "developedBy":"Asha","about":"Built in our lab","published":false}""".formatted(name, category.getCategoryId());
        JsonNode saved = json.readTree(mvc.perform(post("/api/admin/our-products").with(user("1").roles("SUPER_ADMIN"))
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString()).path("data");
        long anchor = saved.path("productId").asLong();
        String photo = image(anchor, "lamp-main"), redPhoto = image(anchor, "lamp-red");
        JsonNode v = saved.path("variants");
        String update = body.replace("\"published\":false", "\"published\":true,\"mainImageId\":\"%s\",\"galleryImageIds\":[\"%s\"]".formatted(photo, photo))
                .replace("{\"values\":[\"Black\"]", "{\"id\":%d,\"expectedStockQuantity\":5,\"values\":[\"Black\"]".formatted(v.get(0).path("id").asLong()))
                .replace("{\"values\":[\"Red\"],\"price\":949,\"manufacturingCost\":400,\"stockQuantity\":3}",
                        "{\"id\":%d,\"expectedStockQuantity\":3,\"values\":[\"Red\"],\"price\":949,\"manufacturingCost\":400,\"stockQuantity\":3,\"imageIds\":[\"%s\"]}"
                                .formatted(v.get(1).path("id").asLong(), redPhoto));
        var response = mvc.perform(put("/api/admin/our-products/" + saved.path("id").asLong()).with(user("1").roles("SUPER_ADMIN"))
                .contentType(MediaType.APPLICATION_JSON).content(update)).andReturn().getResponse();
        response.setCharacterEncoding("UTF-8");
        assertThat(response.getStatus()).as(response.getContentAsString()).isEqualTo(200);
        return json.readTree(response.getContentAsString()).path("data");
    }

    String fetch(String url, int expectedStatus) throws Exception {
        var response = mvc.perform(get(url)).andExpect(status().is(expectedStatus)).andReturn().getResponse();
        response.setCharacterEncoding("UTF-8");
        return response.getContentAsString();
    }

    @Test
    void shareLinkOfACatalogProductPreviewsPhotoNameAndPrice() throws Exception {
        Product p = catalogProduct("Flame Sensor & Module", true);
        String url = SITE + "/products/flame-sensor-and-module-" + p.getProductId();
        String html = fetch("/api/products/" + p.getProductId() + "/share", 200);
        assertThat(html)
                .contains("<meta property=\"og:title\" content=\"Flame Sensor &amp; Module – ₹39\">")
                .contains("<meta property=\"og:url\" content=\"" + url + "\">")
                .contains("<link rel=\"canonical\" href=\"" + url + "\">")
                .contains("<meta property=\"og:image\" content=\"https://img.test/flame-" + p.getProductId() + "/large-1600.webp\">")
                .contains("<meta property=\"product:price:amount\" content=\"39.00\">")
                .contains("<meta property=\"product:price:currency\" content=\"INR\">")
                .contains("₹39 (MRP ₹49, 20% off) · In stock. Detects flame 3.3V to 5V")
                .contains("<meta http-equiv=\"refresh\" content=\"0;url=" + url + "\">");

        // A switched-off product has no preview; visitors still land on the store page.
        Product off = catalogProduct("Old Sensor", false);
        assertThat(fetch("/api/products/" + off.getProductId() + "/share", 404))
                .contains("noindex").doesNotContain("og:title").contains(SITE + "/products/" + off.getProductId());
        fetch("/api/products/999999/share", 404);
    }

    @Test
    void shareLinkOfAnInHouseVariantShowsThatColour() throws Exception {
        String name = "Villpo Lamp " + UUID.randomUUID().toString().substring(0, 6);
        JsonNode page = inHouseProduct(name);
        long anchor = page.path("productId").asLong();
        long red = page.path("variants").get(1).path("productId").asLong();
        String base = SITE + Slugs.ourProductPath(name, anchor);

        String html = fetch("/api/products/" + red + "/share", 200);
        assertThat(html)
                .contains("<meta property=\"og:title\" content=\"" + name + " – Red – ₹949\">")
                .contains("<meta property=\"og:url\" content=\"" + base + "?variant=" + red + "\">")
                .contains("<meta property=\"og:image\" content=\"https://img.test/lamp-red/large-1600.webp\">")
                .contains("<meta property=\"product:brand\" content=\"Villpo\">")
                .contains("Designed &amp; made in-house by Villpo.");
        // The default colour's product id (listed in the catalog) shares the same page with its own price.
        assertThat(fetch("/api/products/" + anchor + "/share", 200))
                .contains(name + " – Black – ₹899").contains("?variant=" + anchor)
                .contains("<meta property=\"og:image\" content=\"https://img.test/lamp-main/large-1600.webp\">");
    }

    @Test
    void sitemapListsEveryPublicPageOnceAtItsReadableUrl() throws Exception {
        Product p = catalogProduct("Rain Sensor", true);
        String name = "Villpo Clock " + UUID.randomUUID().toString().substring(0, 6);
        JsonNode page = inHouseProduct(name);
        long anchor = page.path("productId").asLong();

        String xml = fetch("/api/seo/sitemap.xml", 200);
        assertThat(xml)
                .startsWith("<?xml version=\"1.0\" encoding=\"UTF-8\"?>")
                .contains("<loc>" + SITE + "/</loc>")
                .contains("<loc>" + SITE + "/our-products</loc>")
                .contains("<loc>" + SITE + "/search?category=" + category.getCategoryId() + "</loc>")
                .contains("<loc>" + SITE + "/products/rain-sensor-" + p.getProductId() + "</loc>")
                .contains("<image:loc>https://img.test/flame-" + p.getProductId() + "/large-1600.webp</image:loc>")
                .contains("<loc>" + SITE + Slugs.ourProductPath(name, anchor) + "</loc>")
                .contains("<image:loc>https://img.test/lamp-red/large-1600.webp</image:loc>")
                // The default colour is listed in the catalog, but its page is the in-house page.
                .doesNotContain("/products/" + Slugs.withId(name + " (Black)", anchor))
                .doesNotContain("?variant=");
    }

    @Test
    void merchantFeedHasPriceImageStockAndVariantsForIndia() throws Exception {
        Product p = catalogProduct("Gas Sensor", true);
        String name = "Villpo Fan " + UUID.randomUUID().toString().substring(0, 6);
        JsonNode page = inHouseProduct(name);
        long anchor = page.path("productId").asLong();
        long red = page.path("variants").get(1).path("productId").asLong();

        String xml = fetch("/api/seo/merchant-feed.xml", 200);
        assertThat(xml).contains("<rss version=\"2.0\" xmlns:g=\"http://base.google.com/ns/1.0\">");
        assertThat(xml).contains("<item><g:id>" + p.getProductId() + "</g:id><title>Gas Sensor</title>")
                .contains("<link>" + SITE + "/products/gas-sensor-" + p.getProductId() + "</link>")
                .contains("<g:price>39.00 INR</g:price>")
                .contains("<g:availability>in_stock</g:availability>")
                .contains("<g:shipping><g:country>IN</g:country><g:price>50.00 INR</g:price></g:shipping>");
        String redItem = xml.substring(xml.indexOf("<g:id>" + red + "</g:id>"));
        redItem = redItem.substring(0, redItem.indexOf("</item>"));
        assertThat(redItem)
                .contains("<title>" + name + " – Red</title>")
                .contains("<link>" + SITE + Slugs.ourProductPath(name, anchor) + "?variant=" + red + "</link>")
                .contains("<g:image_link>https://img.test/lamp-red/large-1600.webp</g:image_link>")
                .contains("<g:price>949.00 INR</g:price>")
                .contains("<g:brand>Villpo</g:brand>")
                .contains("<g:item_group_id>" + anchor + "</g:item_group_id>")
                .contains("<g:color>Red</g:color>");
    }
}
