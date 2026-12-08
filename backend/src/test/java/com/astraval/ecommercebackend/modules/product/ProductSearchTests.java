package com.astraval.ecommercebackend.modules.product;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.transaction.annotation.Transactional;

import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.modules.category.Category;

import jakarta.persistence.EntityManager;

@SpringBootTest(properties = {
        "spring.datasource.url=${SEARCH_TEST_DATABASE_URL:jdbc:h2:mem:product-search;MODE=PostgreSQL;DB_CLOSE_DELAY=-1}",
        "spring.datasource.driver-class-name=${SEARCH_TEST_DATABASE_DRIVER:org.h2.Driver}",
        "spring.datasource.username=${SEARCH_TEST_DATABASE_USER:sa}", "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop", "spring.sql.init.mode=never",
        "spring.jpa.defer-datasource-initialization=false", "r2.enabled=false",
        "catalog.cache.enabled=false", "spring.jpa.show-sql=false",
        "logging.level.org.hibernate.SQL=WARN", "logging.level.org.springframework=WARN",
        "jwt.secret=test-secret-key-test-secret-key-123456"
})
@Transactional
class ProductSearchTests {
    @Autowired ProductRepository products;
    @Autowired EntityManager entityManager;
    private final PageRequest page = PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "createdDt"));

    @ParameterizedTest
    @ValueSource(strings = {"Arduino", "rdui", "ard uino", "arduino-uno", "UNO arduino",
            "  ARD\tUINO  ", "arduino_uno", "arduino/uno", "Arduino—Uno", "arduinouno"})
    void findsArduinoDespiteFragmentsSpacingAndSeparators(String query) {
        Product uno = product("Arduino Uno", null, null, true);
        product("Raspberry Pi", null, null, true);
        assertThat(products.searchActiveProducts(query, page).getContent())
                .extracting(Product::getProductId).containsExactly(uno.getProductId());
    }

    @Test void normalizesStoredNamesAndCombinesTermsAcrossFields() {
        Category category = category("Development Boards");
        Product uno = product("ARD-UINO UNO", "USB controller", category, true);
        for (String query : new String[] {"arduino", "controller arduino", "boards uno"}) {
            assertThat(products.searchActiveProducts(query, page).getContent())
                    .extracting(Product::getProductId).containsExactly(uno.getProductId());
        }
        assertThat(products.searchActiveProducts("arduino raspberry", page).getContent())
                .extracting(Product::getProductId).containsExactly(uno.getProductId());
    }

    @ParameterizedTest
    @ValueSource(strings = {"arduno", "arrduino", "ardxino", "ardunio", "arduno uno"})
    void fallsBackForOneMissingExtraWrongOrTransposedLetter(String query) {
        Product uno = product("Arduino Uno", null, null, true);
        product("Raspberry Pi", null, null, true);
        assertThat(products.searchActiveProducts(query, page).getContent())
                .extracting(Product::getProductId).containsExactly(uno.getProductId());
    }

    @Test void ranksExactNamesBeforePrefixesSubstringsAndDescriptionMatches() {
        Product exact = product("Arduino", null, null, true);
        Product prefix = product("Arduino Uno", null, null, true);
        Product substring = product("Compatible Arduino board", null, null, true);
        Product description = product("Starter kit", "Works with Arduino", null, true);
        product("Arduina", null, null, true);
        assertThat(products.searchActiveProducts("arduino", page).getContent())
                .extracting(Product::getProductId).containsExactly(exact.getProductId(), prefix.getProductId(),
                        substring.getProductId(), description.getProductId());
    }

    @Test void appliesCategoryAndVisibilityRulesToEverySearchEntryPoint() {
        Category boards = category("Boards");
        Category kits = category("Kits");
        Product active = product("Arduino Uno", null, boards, true);
        Product inactive = product("Arduino Uno", null, boards, false);
        Product otherCategory = product("Arduino Uno", null, kits, true);
        for (String query : new String[] {"ard uino", "arduno"}) {
            assertThat(products.searchActiveProducts(query, page).getContent())
                    .extracting(Product::getProductId).containsExactlyInAnyOrder(active.getProductId(), otherCategory.getProductId());
            assertThat(products.searchAllProducts(query, page).getTotalElements()).isEqualTo(3);
            assertThat(products.searchActiveProductsByCategory(boards.getCategoryId(), query, page).getContent())
                    .extracting(Product::getProductId).containsExactly(active.getProductId());
            assertThat(products.searchProductsByCategory(boards.getCategoryId(), query, page).getContent())
                    .extracting(Product::getProductId).containsExactlyInAnyOrder(active.getProductId(), inactive.getProductId());
        }
    }

    @Test void doesNotCorrectShortOrNumericModelCodes() {
        product("Arduino Uno R3", null, null, true);
        for (String query : new String[] {"r4", "unx", "nano", "xyzzy"}) {
            assertThat(products.searchActiveProducts(query, page)).as(query).isEmpty();
        }
    }

    @Test void preservesDecimalComponentRatings() {
        Product regulator = product("Regulator 3.3V", null, null, true);
        product("Regulator 33V", null, null, true);
        assertThat(products.searchActiveProducts("3.3v", page).getContent())
                .extracting(Product::getProductId).containsExactly(regulator.getProductId());
    }

    @Test void fallsBackForDescriptionAndCategoryTerms() {
        Product sensor = product("DHT11", "Temperature sensor", category("Components"), true);
        for (String query : new String[] {"temprature", "compnents", "temprature dht11"}) {
            assertThat(products.searchActiveProducts(query, page).getContent())
                    .extracting(Product::getProductId).containsExactly(sensor.getProductId());
        }
    }

    @Test void treatsWildcardsAndEscapeCharactersAsLiteralText() {
        Product special = product("100% sensor_A!", null, null, true);
        product("Other sensor", null, null, true);
        for (String query : new String[] {"%", "100%", "A!", "!"}) {
            assertThat(products.searchActiveProducts(query, page).getContent())
                    .extracting(Product::getProductId).containsExactly(special.getProductId());
        }
        assertThat(products.searchActiveProducts("\\", page)).isEmpty();
    }

    @Test void supportsUncategorizedUnicodeNamesAndWhitespaceBrowsing() {
        Product unicode = product("Électronique तापमान", null, null, true);
        product("Inactive", null, null, false);
        for (String query : new String[] {"ÉLECTRONIQUE", "तापमान", "", "   ", null}) {
            assertThat(products.searchActiveProducts(query, page).getContent())
                    .extracting(Product::getProductId).containsExactly(unicode.getProductId());
        }
        assertThat(products.searchActiveProducts(" -_./ ", page)).isEmpty();
    }

    @Test void keepsCountsAndStableRankingAcrossPagesAndDoesNotFuzzAnEmptyLaterPage() {
        Product first = product("Arduino", null, null, true);
        Product second = product("Arduino Uno", null, null, true);
        product("Arduina", null, null, true);
        var page0 = products.searchActiveProducts("arduino", PageRequest.of(0, 1));
        var page1 = products.searchActiveProducts("arduino", PageRequest.of(1, 1));
        var page2 = products.searchActiveProducts("arduino", PageRequest.of(2, 1));
        assertThat(page0.getTotalElements()).isEqualTo(2);
        assertThat(page0.getTotalPages()).isEqualTo(2);
        assertThat(page0.getContent()).extracting(Product::getProductId).containsExactly(first.getProductId());
        assertThat(page1.getContent()).extracting(Product::getProductId).containsExactly(second.getProductId());
        assertThat(page2.getTotalElements()).isEqualTo(2);
        assertThat(page2).isEmpty();
    }

    @Test void usesStableIdTieBreakersAndPagesTheWholeFuzzyResultSet() {
        Product first = product("Arduino Uno", null, null, true);
        Product second = product("Arduino Uno", null, null, true);
        var firstPage = products.searchActiveProducts("arduno", PageRequest.of(0, 1));
        var secondPage = products.searchActiveProducts("arduno", PageRequest.of(1, 1));
        assertThat(firstPage.getTotalElements()).isEqualTo(2);
        assertThat(firstPage.getContent()).extracting(Product::getProductId).containsExactly(second.getProductId());
        assertThat(secondPage.getContent()).extracting(Product::getProductId).containsExactly(first.getProductId());
    }

    @Test void rejectsOversizedQueriesWithUsefulValidation() {
        assertThatThrownBy(() -> products.searchActiveProducts("a".repeat(201), page))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("200");
        assertThatThrownBy(() -> products.searchActiveProducts("one two three four five six seven eight nine ten eleven twelve thirteen", page))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("12");
    }

    @Test void matchesAnyTermDespiteUnknownWordsAndKeepsFiltersAndPagination() {
        Category components = category("Components");
        Product diode = product("1N4007 diode", null, components, true);
        Product board = product("ESP32 board", null, components, true);
        Product inactive = product("ESP8266", null, components, false);
        Product other = product("1N4148", null, category("Other"), true);
        product("Resistor", null, components, true);
        String query = "1n uhf32 esp";
        assertThat(products.searchActiveProducts(query, page).getContent())
                .extracting(Product::getProductId)
                .containsExactlyInAnyOrder(diode.getProductId(), board.getProductId(), other.getProductId());
        assertThat(products.searchAllProducts(query, page).getTotalElements()).isEqualTo(4);
        assertThat(products.searchProductsByCategory(components.getCategoryId(), query, page).getContent())
                .extracting(Product::getProductId)
                .containsExactlyInAnyOrder(diode.getProductId(), board.getProductId(), inactive.getProductId());
        var first = products.searchActiveProductsByCategory(components.getCategoryId(), query, PageRequest.of(0, 1));
        var second = products.searchActiveProductsByCategory(components.getCategoryId(), query, PageRequest.of(1, 1));
        assertThat(first.getTotalElements()).isEqualTo(2);
        assertThat(second.getTotalElements()).isEqualTo(2);
        assertThat(first.getContent()).extracting(Product::getProductId).containsExactly(board.getProductId());
        assertThat(second.getContent()).extracting(Product::getProductId).containsExactly(diode.getProductId());
    }

    @Test void ranksFullQueryMatchesAheadOfIndividualTerms() {
        Product full = product("ESP 1N", null, null, true);
        Product partial = product("ESP32", null, null, true);
        assertThat(products.searchActiveProducts("esp 1n", page).getContent())
                .extracting(Product::getProductId).containsExactly(full.getProductId(), partial.getProductId());
    }

    private Product product(String name, String description, Category category, boolean active) {
        Product product = new Product();
        product.setName(name);
        product.setDescription(description);
        product.setCategory(category);
        product.setIsActive(active);
        product.setPrice(new BigDecimal("125.50"));
        product.setCreatedDt(LocalDateTime.of(2026, 1, 1, 0, 0));
        return products.saveAndFlush(product);
    }

    private Category category(String name) {
        Category category = new Category();
        category.setCategoryName(name);
        entityManager.persist(category);
        return category;
    }
}
