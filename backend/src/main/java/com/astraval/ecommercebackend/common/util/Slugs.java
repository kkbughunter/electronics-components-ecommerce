package com.astraval.ecommercebackend.common.util;

import java.text.Normalizer;
import java.util.Locale;

/**
 * Readable storefront URLs such as {@code /products/raspberry-pi-4-model-b-76}: the name is for people and
 * search engines, the trailing id is what the page loads, so renaming a product never breaks a link.
 * Keep in sync with frontend {@code src/core/utils/slug.js}.
 */
public final class Slugs {
    private static final int MAX_SLUG = 80;

    private Slugs() {
    }

    public static String slug(String text) {
        if (text == null) return "";
        String slug = Normalizer.normalize(text, Normalizer.Form.NFKD).replaceAll("\\p{M}+", "")
                .toLowerCase(Locale.ROOT)
                .replace("&", " and ")
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (slug.length() > MAX_SLUG) {
            slug = slug.substring(0, MAX_SLUG);
            int cut = slug.lastIndexOf('-');
            if (cut > MAX_SLUG / 2) slug = slug.substring(0, cut);
            slug = slug.replaceAll("-+$", "");
        }
        return slug;
    }

    public static String withId(String name, Long id) {
        String slug = slug(name);
        return slug.isEmpty() ? String.valueOf(id) : slug + "-" + id;
    }

    public static String productPath(String name, Long productId) {
        return "/products/" + withId(name, productId);
    }

    public static String ourProductPath(String name, Long anchorProductId) {
        return "/our-products/" + withId(name, anchorProductId);
    }
}
