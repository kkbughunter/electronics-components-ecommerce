package com.astraval.ecommercebackend.modules.ourproduct;

import static org.assertj.core.api.Assertions.assertThat;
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
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.astraval.ecommercebackend.modules.backoffice.inventory.StockLotRepository;
import com.astraval.ecommercebackend.modules.backoffice.vendor.VendorProductPriceRepository;
import com.astraval.ecommercebackend.modules.category.Category;
import com.astraval.ecommercebackend.modules.category.CategoryRepository;
import com.astraval.ecommercebackend.modules.product.Product;
import com.astraval.ecommercebackend.modules.product.ProductRepository;
import com.astraval.ecommercebackend.modules.upload.ImageProcessingStatus;
import com.astraval.ecommercebackend.modules.upload.Upload;
import com.astraval.ecommercebackend.modules.upload.UploadRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

@SpringBootTest(properties = {"spring.datasource.url=jdbc:h2:mem:ourproducts;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect", "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.sql.init.mode=never", "spring.jpa.defer-datasource-initialization=false", "r2.enabled=false",
        "jwt.secret=test-secret-key-test-secret-key-123456"})
class OurProductApiTests {
    static final String ADMIN = "SUPER_ADMIN";
    final ObjectMapper json = new ObjectMapper();

    @Autowired WebApplicationContext context;
    @Autowired ProductRepository products;
    @Autowired CategoryRepository categories;
    @Autowired UploadRepository uploads;
    @Autowired StockLotRepository lots;
    @Autowired VendorProductPriceRepository vendorPrices;
    @Autowired OurProductRepository ourProducts;
    MockMvc mvc;
    Integer categoryId;
    String name;

    @BeforeEach
    void setup() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        Category c = new Category();
        c.setCategoryName("Boards " + UUID.randomUUID());
        categoryId = categories.saveAndFlush(c).getCategoryId();
        name = "Villpo Lamp " + UUID.randomUUID().toString().substring(0, 8);
    }

    String image(Object relatedId) {
        Upload u = new Upload();
        u.setFilename("lamp.webp");
        u.setStoredFilename("lamp.webp");
        u.setUploadedPath("test/source");
        u.setUploadType("PRODUCT_IMAGE");
        u.setRelatedId(String.valueOf(relatedId));
        u.setCreatedBy("1");
        u.setProcessingStatus(ImageProcessingStatus.READY);
        u.setLargeObjectKey("test/large.webp");
        return uploads.saveAndFlush(u).getUploadId();
    }

    /** Color = Black (₹899, 5 pcs) and Red (₹949, 3 pcs), each costing ₹400 to make. */
    String body(String variants, String extra) {
        return """
            {"name":"%s","categoryId":%d,"gstPercentage":18,"hsnCode":"9405","weightKg":0.25,
             "optionNames":["Color"],"variants":%s,
             "developedBy":"Asha, Ravi Kumar","about":"Built in our lab","videoOrientation":"VERTICAL","displayOrder":1,
             "published":false%s}
            """.formatted(name, categoryId, variants, extra);
    }

    static final String TWO_COLORS = """
        [{"values":["Black"],"price":899,"maxPrice":999,"manufacturingCost":400,"stockQuantity":5},
         {"values":["Red"],"price":949,"manufacturingCost":400,"stockQuantity":3}]""";

    ResultActions send(String method, String url, String content, String role) throws Exception {
        var request = switch (method) {
            case "POST" -> post(url);
            case "PUT" -> put(url);
            default -> patch(url);
        };
        return mvc.perform(request.with(user("1").roles(role)).contentType(MediaType.APPLICATION_JSON).content(content));
    }

    JsonNode create() throws Exception {
        String response = send("POST", "/api/admin/our-products", body(TWO_COLORS, ""), ADMIN)
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return json.readTree(response).path("data");
    }

    /** Re-sends the saved variants with their ids and loaded stock, optionally publishing with photos. */
    String update(JsonNode saved, String variantsJson, boolean published, String photo) {
        String extra = photo == null ? "" : ",\"mainImageId\":\"%s\",\"galleryImageIds\":[\"%s\"]".formatted(photo, photo);
        return body(variantsJson, extra).replace("\"published\":false", "\"published\":" + published);
    }

    String variantsOf(JsonNode saved, int blackStock, int redStock) {
        JsonNode v = saved.path("variants");
        return """
            [{"id":%d,"values":["Black"],"price":899,"maxPrice":999,"manufacturingCost":400,"stockQuantity":%d,"expectedStockQuantity":%d},
             {"id":%d,"values":["Red"],"price":949,"manufacturingCost":400,"stockQuantity":%d,"expectedStockQuantity":%d}]"""
                .formatted(v.get(0).path("id").asLong(), blackStock, v.get(0).path("stockQuantity").asInt(),
                        v.get(1).path("id").asLong(), redStock, v.get(1).path("stockQuantity").asInt());
    }

    @Test
    void createsStandaloneProductWithColorVariantsAndManufacturingCost() throws Exception {
        JsonNode saved = create();
        assertThat(saved.path("name").asText()).isEqualTo(name);
        assertThat(saved.path("options").get(0).path("name").asText()).isEqualTo("Color");
        JsonNode black = saved.path("variants").get(0), red = saved.path("variants").get(1);
        assertThat(black.path("values").get(0).asText()).isEqualTo("Black");
        assertThat(black.path("manufacturingCost").decimalValue()).isEqualByComparingTo("400");
        assertThat(red.path("stockQuantity").asInt()).isEqualTo(3);

        Product redProduct = products.findById(red.path("productId").asLong()).orElseThrow();
        assertThat(redProduct.getName()).isEqualTo(name + " (Red)");
        assertThat(redProduct.getPrice()).isEqualByComparingTo("949");
        assertThat(redProduct.getHsnCode()).isEqualTo("9405");
        assertThat(redProduct.getCategory().getCategoryId()).isEqualTo(categoryId);
        assertThat(redProduct.getCatalogHidden()).isTrue();
        // No vendor: stock is a non-estimated production batch at the manufacturing cost.
        assertThat(vendorPrices.findAll()).noneMatch(v -> v.getProductId().equals(redProduct.getProductId()));
        var redLots = lots.findByProductIdOrderByIdAsc(redProduct.getProductId());
        assertThat(redLots).singleElement().satisfies(lot -> {
            assertThat(lot.getSource()).isEqualTo("PRODUCTION");
            assertThat(lot.getRemainingQuantity()).isEqualTo(3);
            assertThat(lot.getUnitCost()).isEqualByComparingTo("400");
            assertThat(lot.isEstimatedCost()).isFalse();
            assertThat(lot.getVendorId()).isNull();
        });
    }

    @Test
    void publishedPageShowsVariantsAndListsOneInTheCatalog() throws Exception {
        JsonNode saved = create();
        long id = saved.path("id").asLong();
        long anchor = saved.path("productId").asLong();
        long redId = saved.path("variants").get(1).path("productId").asLong();
        String photo = image(anchor);

        // Unpublished: hidden from the public page and the catalog.
        mvc.perform(get("/api/our-products/" + anchor)).andExpect(status().isNotFound());
        assertThat(catalogIds()).doesNotContain(anchor, redId);

        // Red has its own photos, shown first when Red is chosen; the first is Red's cart thumbnail.
        String redFront = image(anchor), redBack = image(anchor);
        String withRedPhotos = variantsOf(saved, 5, 3).replace("\"stockQuantity\":3,\"expectedStockQuantity\":3}",
                "\"stockQuantity\":3,\"expectedStockQuantity\":3,\"imageIds\":[\"%s\",\"%s\"]}".formatted(redFront, redBack));
        send("PUT", "/api/admin/our-products/" + id, update(saved, withRedPhotos, true, photo), ADMIN)
                .andExpect(status().isOk());
        assertThat(products.findById(redId).orElseThrow().getMainImageUploadId()).isEqualTo(redFront);
        // Any variant's product id opens the page; the manufacturing cost stays private.
        mvc.perform(get("/api/our-products/" + redId)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.productId").value(anchor))
                .andExpect(jsonPath("$.data.options[0].values[1]").value("Red"))
                .andExpect(jsonPath("$.data.variants.length()").value(2))
                .andExpect(jsonPath("$.data.variants[1].price").value(949))
                .andExpect(jsonPath("$.data.variants[1].manufacturingCost").doesNotExist())
                .andExpect(jsonPath("$.data.variants[1].images[0].uploadId").value(redFront))
                .andExpect(jsonPath("$.data.variants[1].images[1].uploadId").value(redBack))
                .andExpect(jsonPath("$.data.variants[0].images.length()").value(0))
                .andExpect(jsonPath("$.data.product.price").value(899))
                .andExpect(jsonPath("$.data.product.priceVaries").value(true))
                .andExpect(jsonPath("$.data.product.stockQuantity").value(8))
                .andExpect(jsonPath("$.data.developers[1]").value("Ravi Kumar"));
        mvc.perform(get("/api/our-products")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.id == " + id + ")].name").value(name));
        assertThat(catalogIds()).contains(anchor).doesNotContain(redId);

        // Switching off Black: Red becomes the catalog entry and Black leaves the page.
        String blackOff = variantsOf(saved, 5, 3).replaceFirst("\"expectedStockQuantity\":5", "\"expectedStockQuantity\":5,\"active\":false");
        send("PUT", "/api/admin/our-products/" + id, update(saved, blackOff, true, photo), ADMIN).andExpect(status().isOk());
        mvc.perform(get("/api/our-products/" + anchor)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.variants.length()").value(1))
                .andExpect(jsonPath("$.data.variants[0].productId").value(redId));
        assertThat(catalogIds()).contains(redId).doesNotContain(anchor);

        send("PATCH", "/api/admin/our-products/" + id + "/status", "{\"published\":false}", ADMIN).andExpect(status().isOk());
        mvc.perform(get("/api/our-products/" + redId)).andExpect(status().isNotFound());
        assertThat(catalogIds()).doesNotContain(anchor, redId);
    }

    @Test
    void comingSoonPageIsVisibleButHidesPriceAndStaysOutOfTheCatalog() throws Exception {
        JsonNode saved = create();
        long id = saved.path("id").asLong();
        long anchor = saved.path("productId").asLong();
        long redId = saved.path("variants").get(1).path("productId").asLong();
        String photo = image(anchor);

        String soon = update(saved, variantsOf(saved, 5, 3), true, photo)
                .replace("\"published\":true", "\"published\":true,\"comingSoon\":true,\"showPriceWhenComingSoon\":false");
        send("PUT", "/api/admin/our-products/" + id, soon, ADMIN).andExpect(status().isOk());

        // Visible on its page, with no price for customers, and kept out of the catalog and search.
        mvc.perform(get("/api/our-products/" + anchor)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.comingSoon").value(true))
                .andExpect(jsonPath("$.data.showPriceWhenComingSoon").value(false))
                .andExpect(jsonPath("$.data.product.price").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.data.variants[1].price").value(org.hamcrest.Matchers.nullValue()));
        mvc.perform(get("/api/our-products")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data[?(@.id == " + id + ")].name").value(name));
        assertThat(products.findById(redId).orElseThrow().getComingSoon()).isTrue();
        assertThat(catalogIds()).doesNotContain(anchor, redId);

        // Showing the price while coming soon.
        String priced = soon.replace("\"showPriceWhenComingSoon\":false", "\"showPriceWhenComingSoon\":true");
        send("PUT", "/api/admin/our-products/" + id, priced, ADMIN).andExpect(status().isOk());
        mvc.perform(get("/api/our-products/" + anchor)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.product.price").value(899))
                .andExpect(jsonPath("$.data.variants[1].price").value(949));

        // Going live again lifts the flags and returns the page to the catalog.
        send("PUT", "/api/admin/our-products/" + id, update(saved, variantsOf(saved, 5, 3), true, photo), ADMIN)
                .andExpect(status().isOk());
        assertThat(products.findById(redId).orElseThrow().getComingSoon()).isNull();
        assertThat(catalogIds()).contains(anchor);
    }

    @Test
    void ourProductVariantsAreNotListedOnTheAdminProductsPage() throws Exception {
        JsonNode saved = create();
        long anchor = saved.path("productId").asLong();
        long redId = saved.path("variants").get(1).path("productId").asLong();

        // The admin Products page searches by name; Our Products are managed on their own page instead.
        mvc.perform(get("/api/products").param("q", name).with(user("1").roles(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[?(@.productId == " + anchor + ")]").isEmpty())
                .andExpect(jsonPath("$.data.content[?(@.productId == " + redId + ")]").isEmpty());
        assertThat(products.searchAllProducts(name, PageRequest.of(0, 50)).getContent())
                .extracting(Product::getProductId).doesNotContain(anchor, redId);
    }

    @Test
    void bannerSectionShowsAfterAboutWithItsOwnHeading() throws Exception {
        JsonNode saved = create();
        long id = saved.path("id").asLong();
        String photo = image(saved.path("productId").asLong());
        String banner = image(saved.path("productId").asLong());
        String story = ",\"storyTitle\":\"Inside the lamp\",\"storyBlocks\":[" +
                "{\"imageId\":\"%s\",\"title\":\"Warm light\",\"text\":\"Three colour temperatures.\",\"layout\":\"IMAGE_RIGHT\",\"theme\":\"DARK\"}," +
                "{\"imageId\":\"%s\",\"layout\":\"FULL\"},{\"title\":\" \"}]";
        String content = update(saved, variantsOf(saved, 5, 3), true, photo)
                .replace("\"published\":true", "\"published\":true" + story.formatted(banner, banner));
        send("PUT", "/api/admin/our-products/" + id, content, ADMIN).andExpect(status().isOk());
        mvc.perform(get("/api/our-products/" + saved.path("productId").asLong())).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.storyTitle").value("Inside the lamp"))
                .andExpect(jsonPath("$.data.storyBlocks.length()").value(2))
                .andExpect(jsonPath("$.data.storyBlocks[0].title").value("Warm light"))
                .andExpect(jsonPath("$.data.storyBlocks[0].layout").value("IMAGE_RIGHT"))
                .andExpect(jsonPath("$.data.storyBlocks[0].theme").value("DARK"))
                .andExpect(jsonPath("$.data.storyBlocks[1].image.uploadId").value(banner));

        String badLayout = content.replace("IMAGE_RIGHT", "SIDEWAYS");
        send("PUT", "/api/admin/our-products/" + id, badLayout, ADMIN).andExpect(status().isBadRequest());
        String foreign = content.replace("{\"imageId\":\"" + banner + "\",\"layout\":\"FULL\"}",
                "{\"imageId\":\"" + image(999999) + "\",\"layout\":\"FULL\"}");
        send("PUT", "/api/admin/our-products/" + id, foreign, ADMIN).andExpect(status().isBadRequest());
    }

    java.util.List<Long> catalogIds() {
        return products.searchActiveProducts("", PageRequest.of(0, 500)).map(Product::getProductId).getContent();
    }

    @Test
    void stockChangesAreBookedAsProductionAndGuardAgainstConcurrentSales() throws Exception {
        JsonNode saved = create();
        long id = saved.path("id").asLong();
        long blackId = saved.path("variants").get(0).path("productId").asLong();

        send("PUT", "/api/admin/our-products/" + id, update(saved, variantsOf(saved, 9, 3), false, null), ADMIN)
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.variants[0].stockQuantity").value(9));
        assertThat(lots.findByProductIdOrderByIdAsc(blackId)).hasSize(2)
                .allMatch(lot -> lot.getSource().equals("PRODUCTION"));

        // The editor still believes Black has 5 pieces: refuse instead of overwriting.
        send("PUT", "/api/admin/our-products/" + id, update(saved, variantsOf(saved, 7, 3), false, null), ADMIN)
                .andExpect(status().isBadRequest());

        JsonNode reloaded = json.readTree(mvc.perform(get("/api/admin/our-products/" + id).with(user("1").roles(ADMIN)))
                .andReturn().getResponse().getContentAsString()).path("data");
        send("PUT", "/api/admin/our-products/" + id, update(reloaded, variantsOf(reloaded, 7, 3), false, null), ADMIN)
                .andExpect(status().isOk());
        assertThat(products.findById(blackId).orElseThrow().getStockQuantity()).isEqualTo(7);
    }

    @Test
    void addsAndRemovesVariants() throws Exception {
        JsonNode saved = create();
        long id = saved.path("id").asLong();
        JsonNode black = saved.path("variants").get(0);
        long redId = saved.path("variants").get(1).path("productId").asLong();

        String blackAndYellow = """
            [{"id":%d,"values":["Black"],"price":899,"manufacturingCost":400,"stockQuantity":5,"expectedStockQuantity":5},
             {"values":["Yellow"],"price":979,"manufacturingCost":420,"stockQuantity":2}]""".formatted(black.path("id").asLong());
        send("PUT", "/api/admin/our-products/" + id, update(saved, blackAndYellow, false, null), ADMIN)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.variants.length()").value(2))
                .andExpect(jsonPath("$.data.variants[1].values[0]").value("Yellow"));
        Product red = products.findById(redId).orElseThrow();
        assertThat(red.getIsActive()).isFalse();
        assertThat(red.getCatalogHidden()).isTrue();

        // The default variant holds the photos: it can be switched off but not removed.
        String yellowOnly = """
            [{"values":["Blue"],"price":979,"manufacturingCost":420,"stockQuantity":0}]""";
        send("PUT", "/api/admin/our-products/" + id, update(saved, yellowOnly, false, null), ADMIN)
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsInvalidInput() throws Exception {
        String url = "/api/admin/our-products";
        String[] invalid = {
            body(TWO_COLORS.replace("\"price\":949", "\"price\":350"), ""),            // below manufacturing cost
            body(TWO_COLORS.replace("\"Red\"", "\"black\""), ""),                       // duplicate combination
            body(TWO_COLORS.replace("[\"Red\"]", "[\"Red\",\"XL\"]"), ""),              // value count mismatch
            body(TWO_COLORS, "").replace("[\"Color\"]", "[]"),                          // two variants without an option
            body(TWO_COLORS.replace(",\"manufacturingCost\":400,\"stockQuantity\":3", ",\"stockQuantity\":3"), ""),
            body(TWO_COLORS, "").replace("\"hsnCode\":\"9405\"", "\"hsnCode\":\"94\""),
            body(TWO_COLORS, "").replace("Asha, Ravi Kumar", "<script>"),
            body(TWO_COLORS, ",\"youtubeUrl\":\"javascript:alert(1)\""),
            body(TWO_COLORS, ",\"mainImageId\":\"" + image(999999) + "\""),            // photos need a saved product
            body(TWO_COLORS, "").replace("\"published\":false", "\"published\":true"), // publishing needs a photo
        };
        for (String content : invalid) send("POST", url, content, ADMIN).andExpect(status().isBadRequest());

        JsonNode saved = create();
        String foreign = image(999999);
        send("PUT", url + "/" + saved.path("id").asLong(), update(saved, variantsOf(saved, 5, 3), false, foreign), ADMIN)
                .andExpect(status().isBadRequest());
    }

    @Test
    void pagesSavedBeforeVariantsKeepTheirLinkedProduct() throws Exception {
        Product p = new Product();
        p.setName("Legacy Board");
        p.setDescription("Linked catalog product");
        p.setPrice(new BigDecimal("899"));
        p.setPurchaseCost(new BigDecimal("500"));
        p.setStockQuantity(4);
        long productId = products.saveAndFlush(p).getProductId();
        OurProduct legacy = new OurProduct();
        legacy.setProduct(p);
        legacy.setPublished(true);
        legacy.setDevelopedBy("Asha");
        legacy.setAbout("Old page");
        long id = ourProducts.saveAndFlush(legacy).getId();

        mvc.perform(get("/api/our-products/" + productId)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.product.name").value("Legacy Board"))
                .andExpect(jsonPath("$.data.variants[0].productId").value(productId));

        String variant = """
            [{"productId":%d,"values":[],"price":999,"manufacturingCost":500,"stockQuantity":4,"expectedStockQuantity":4}]"""
                .formatted(productId);
        String content = body(variant, "").replace("[\"Color\"]", "[]");
        send("PUT", "/api/admin/our-products/" + id, content, ADMIN).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.variants.length()").value(1))
                .andExpect(jsonPath("$.data.variants[0].productId").value(productId))
                .andExpect(jsonPath("$.data.variants[0].price").value(999));
        Product updated = products.findById(productId).orElseThrow();
        assertThat(updated.getName()).isEqualTo(name);
        assertThat(updated.getStockQuantity()).isEqualTo(4);
        assertThat(lots.findByProductIdOrderByIdAsc(productId)).isEmpty();

        // Deleting the page returns a linked product to the normal catalog instead of switching it off.
        mvc.perform(delete("/api/admin/our-products/" + id).with(user("1").roles(ADMIN))).andExpect(status().isOk());
        updated = products.findById(productId).orElseThrow();
        assertThat(updated.getIsActive()).isTrue();
        assertThat(updated.getCatalogHidden()).isNull();
    }

    @Test
    void onlySuperAdminCanManage() throws Exception {
        for (String role : new String[] {"USER", "ADMIN"}) {
            send("POST", "/api/admin/our-products", body(TWO_COLORS, ""), role).andExpect(status().isForbidden());
        }
        long id = create().path("id").asLong();
        mvc.perform(delete("/api/admin/our-products/" + id).with(user("1").roles("USER"))).andExpect(status().isForbidden());
        mvc.perform(delete("/api/admin/our-products/" + id).with(user("1").roles(ADMIN))).andExpect(status().isOk());
    }
}
