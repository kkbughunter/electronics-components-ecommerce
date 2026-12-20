package com.astraval.ecommercebackend.modules.seo;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

class SeoFormatTest {

    @Test
    void rupeesUseIndianGrouping() {
        assertThat(SeoService.rupees(new BigDecimal("39"))).isEqualTo("₹39");
        assertThat(SeoService.rupees(new BigDecimal("2099.00"))).isEqualTo("₹2,099");
        assertThat(SeoService.rupees(new BigDecimal("17599"))).isEqualTo("₹17,599");
        assertThat(SeoService.rupees(new BigDecimal("100000.5"))).isEqualTo("₹1,00,000.50");
        assertThat(SeoService.rupees(new BigDecimal("12345678"))).isEqualTo("₹1,23,45,678");
    }

    @Test
    void markdownBecomesPlainText() {
        assertThat(SeoService.plain("**Fast** board\n\n- WiFi\n- [BLE](https://x)\n1. Type-C")).isEqualTo("Fast board WiFi BLE Type-C");
        assertThat(SeoService.plain(null)).isEmpty();
        assertThat(SeoService.cut("one two three four five", 16)).isEqualTo("one two three…");
        assertThat(SeoService.cut("short", 12)).isEqualTo("short");
    }

    @Test
    void escapingIsSafeForHtmlAndXml() {
        assertThat(SeoService.esc("A&B <\"x\"> 'y' ₹5\u0001")).isEqualTo("A&amp;B &lt;&quot;x&quot;&gt; &#39;y&#39; ₹5");
    }
}
