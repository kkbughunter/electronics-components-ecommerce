package com.astraval.ecommercebackend.common.util;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Same cases as frontend src/core/utils/slug.test.js: both sides must build identical URLs. */
class SlugsTest {

    @Test
    void keepsReadableWordsOnly() {
        assertThat(Slugs.slug("Orbi the Pre-Build Desk Buddy | Desk Companion")).isEqualTo("orbi-the-pre-build-desk-buddy-desk-companion");
        assertThat(Slugs.slug("1000uF 16V Capacitors - Radial, 105°C")).isEqualTo("1000uf-16v-capacitors-radial-105-c");
        assertThat(Slugs.slug("Café & Crème")).isEqualTo("cafe-and-creme");
        assertThat(Slugs.slug("  ---  ")).isEmpty();
        assertThat(Slugs.slug(null)).isEmpty();
    }

    @Test
    void cutsLongNamesAtAWordBoundary() {
        String slug = Slugs.slug("ESP32 30-Pin Development Board with USB Type-C Dual-Core WiFi + Bluetooth BLE Microcontroller Module for IoT projects");
        assertThat(slug).hasSizeLessThanOrEqualTo(80).doesNotEndWith("-");
        assertThat("esp32-30-pin-development-board-with-usb-type-c-dual-core-wifi-bluetooth-ble-microcontroller-module").startsWith(slug);
    }

    @Test
    void appendsTheId() {
        assertThat(Slugs.withId("Raspberry Pi 4", 76L)).isEqualTo("raspberry-pi-4-76");
        assertThat(Slugs.withId("", 9L)).isEqualTo("9");
        assertThat(Slugs.productPath("Flame Sensor Module", 3L)).isEqualTo("/products/flame-sensor-module-3");
        assertThat(Slugs.ourProductPath("Orbi Desk Buddy", 106L)).isEqualTo("/our-products/orbi-desk-buddy-106");
    }
}
