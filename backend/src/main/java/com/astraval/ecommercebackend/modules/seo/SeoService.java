package com.astraval.ecommercebackend.modules.seo;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.astraval.ecommercebackend.modules.backoffice.company.DeliveryPricingService;
import com.astraval.ecommercebackend.common.util.Slugs;
import com.astraval.ecommercebackend.modules.innovation.InnovationService;
import com.astraval.ecommercebackend.modules.ourproduct.OurProductService;
import com.astraval.ecommercebackend.modules.product.Product;
import com.astraval.ecommercebackend.modules.product.ProductRepository;
import com.astraval.ecommercebackend.modules.upload.UploadService;
import com.astraval.ecommercebackend.modules.upload.dto.UploadResponse;

/**
 * What search engines, shopping feeds and link previews see: every product the store sells, at the URL the
 * storefront shows it (catalog page, in-house product page or innovation showcase), with its photo and price.
 * <ul>
 * <li>{@code /api/products/{id}/share}: the one share link for any product, with Open Graph tags for WhatsApp & co.</li>
 * <li>{@code /api/seo/sitemap.xml}: every public page, with product photos (referenced from robots.txt).</li>
 * <li>{@code /api/seo/merchant-feed.xml}: a Google Merchant Center feed (free listings in Google Shopping, India).</li>
 * </ul>
 */
@Service
@Transactional(readOnly = true)
public class SeoService {
    static final String STORE = "Villpo Store";
    static final String IN_HOUSE_BRAND = "Villpo";
    private static final Map<String, String> VARIANT_ATTRIBUTES = Map.of(
            "color", "color", "colour", "color", "size", "size", "material", "material", "pattern", "pattern");
    private static final List<String> STATIC_PAGES = List.of(
            "/", "/search", "/our-products", "/innovation", "/legal/returns", "/legal/terms", "/legal/privacy");

    private final ProductRepository products;
    private final OurProductService ourProducts;
    private final InnovationService innovations;
    private final UploadService uploads;
    private final DeliveryPricingService delivery;
    private final String site;

    public SeoService(ProductRepository products, OurProductService ourProducts, InnovationService innovations,
            UploadService uploads, DeliveryPricingService delivery, @Value("${frontend.url}") String site) {
        this.products = products;
        this.ourProducts = ourProducts;
        this.innovations = innovations;
        this.uploads = uploads;
        this.delivery = delivery;
        this.site = site.replaceAll("/+$", "");
    }

    /**
     * One sellable item as the store shows it. {@code path} is the storefront page; {@code groupId} and
     * {@code attributes} are set for variants of an in-house product (for example its colour).
     */
    record Listing(Long productId, String title, String description, String path, List<String> images,
            BigDecimal price, BigDecimal maxPrice, boolean inStock, boolean orderable, String category, String brand,
            Long groupId, Map<String, String> attributes, BigDecimal weightKg, LocalDateTime updated) {
        String image() {
            return images.isEmpty() ? null : images.get(0);
        }
    }

    /** A share page; {@code null} when the product is not for sale (the page then just forwards to the store). */
    public SharePage share(Long productId) {
        Listing listing = shareListing(productId);
        if (listing == null) return new SharePage(false, redirectPage(site + "/products/" + productId));
        return new SharePage(true, sharePage(listing));
    }

    public record SharePage(boolean found, String html) {
    }

    private Listing shareListing(Long productId) {
        Optional<Map<String, Object>> page = ourProducts.publicPage(productId);
        if (page.isPresent()) {
            List<Listing> variants = ourListings(page.get());
            return variants.stream().filter(l -> l.productId().equals(productId)).findFirst()
                    .orElse(variants.isEmpty() ? null : variants.get(0));
        }
        Product product = products.findById(productId).orElse(null);
        if (product == null || !Boolean.TRUE.equals(product.getIsActive())) return null;
        return catalogListing(product, innovations.links(), imagesOf(List.of(product)));
    }

    // ---- listings ----

    /** Everything the store sells, each once, at its storefront URL. */
    List<Listing> listings() {
        List<Listing> result = new ArrayList<>();
        Set<Long> inHouse = new LinkedHashSet<>();
        for (Map<String, Object> page : ourProducts.publicPages()) {
            List<Listing> variants = ourListings(page);
            variants.forEach(v -> inHouse.add(v.productId()));
            inHouse.add(asLong(page.get("productId")));
            result.addAll(variants);
        }
        Map<Long, String> innovationLinks = innovations.links();
        List<Product> catalog = products.findByIsActiveTrue().stream()
                .filter(p -> !Boolean.TRUE.equals(p.getCatalogHidden()) && !Boolean.TRUE.equals(p.getComingSoon()))
                .filter(p -> !inHouse.contains(p.getProductId()))
                .toList();
        Map<String, UploadResponse> images = imagesOf(catalog);
        for (Product p : catalog) result.add(catalogListing(p, innovationLinks, images));
        return result;
    }

    private Listing catalogListing(Product p, Map<Long, String> innovationLinks, Map<String, UploadResponse> images) {
        String innovation = innovationLinks.get(p.getProductId());
        String path = innovation != null ? "/innovation/" + innovation : Slugs.productPath(p.getName(), p.getProductId());
        String image = large(images.get(p.getMainImageUploadId()));
        int stock = p.getStockQuantity() == null ? 0 : p.getStockQuantity();
        return new Listing(p.getProductId(), p.getName(), plain(p.getDescription()), path,
                image == null ? List.of() : List.of(image), p.getPrice(), p.getMaxPrice(), stock > 0, true,
                p.getCategory() == null ? null : p.getCategory().getCategoryName(), null, null, Map.of(), p.getWeightKg(),
                p.getModifiedDt() != null ? p.getModifiedDt() : p.getCreatedDt());
    }

    /** One listing per variant on sale; variants of a page with options link to that option. */
    @SuppressWarnings("unchecked")
    private List<Listing> ourListings(Map<String, Object> page) {
        Map<String, Object> product = (Map<String, Object>) page.get("product");
        List<Map<String, Object>> variants = (List<Map<String, Object>>) page.get("variants");
        List<Map<String, Object>> options = (List<Map<String, Object>>) page.get("options");
        Long anchor = asLong(page.get("productId"));
        String name = Objects.toString(product.get("name"), "");
        String base = Slugs.ourProductPath(name, anchor);
        boolean comingSoon = Boolean.TRUE.equals(page.get("comingSoon"));
        boolean grouped = variants.size() > 1;
        String about = plain(Objects.toString(page.get("about") != null ? page.get("about") : product.get("description"), ""));
        String mainImage = large((Map<String, Object>) page.get("mainImage"));
        List<String> gallery = ((List<Map<String, Object>>) page.getOrDefault("gallery", List.of())).stream()
                .map(SeoService::large).filter(Objects::nonNull).toList();
        List<Listing> result = new ArrayList<>();
        for (Map<String, Object> v : variants) {
            Long id = asLong(v.get("productId"));
            List<String> values = (List<String>) v.getOrDefault("values", List.of());
            Map<String, String> attributes = new LinkedHashMap<>();
            for (int i = 0; i < options.size() && i < values.size(); i++) {
                String attribute = VARIANT_ATTRIBUTES.get(Objects.toString(options.get(i).get("name"), "").trim().toLowerCase(Locale.ROOT));
                if (attribute != null && values.get(i) != null) attributes.put(attribute, values.get(i));
            }
            LinkedHashSet<String> images = new LinkedHashSet<>();
            ((List<Map<String, Object>>) v.getOrDefault("images", List.of())).stream().map(SeoService::large).filter(Objects::nonNull).forEach(images::add);
            if (mainImage != null) images.add(mainImage);
            if (!grouped) images.addAll(gallery);
            int stock = v.get("stockQuantity") == null ? 0 : ((Number) v.get("stockQuantity")).intValue();
            result.add(new Listing(id,
                    grouped && !values.isEmpty() ? name + " – " + String.join(" / ", values) : name,
                    about, grouped ? base + "?variant=" + id : base, List.copyOf(images),
                    (BigDecimal) v.get("price"), (BigDecimal) v.get("maxPrice"),
                    !Boolean.FALSE.equals(v.get("isActive")) && stock > 0, !comingSoon,
                    Objects.toString(product.get("categoryName"), null), IN_HOUSE_BRAND, grouped ? anchor : null,
                    attributes, (BigDecimal) product.get("weightKg"), (LocalDateTime) page.get("updatedAt")));
        }
        return result;
    }

    private Map<String, UploadResponse> imagesOf(List<Product> list) {
        List<String> ids = list.stream().map(Product::getMainImageUploadId).filter(Objects::nonNull).toList();
        return ids.isEmpty() ? Map.of() : uploads.getUploadResponses(ids);
    }

    // ---- share page ----

    private String sharePage(Listing l) {
        String url = site + l.path();
        boolean priced = l.orderable() && l.price() != null && l.price().signum() > 0;
        String title = priced ? l.title() + " – " + rupees(l.price()) : l.title();
        StringBuilder summary = new StringBuilder();
        if (priced) {
            summary.append(rupees(l.price()));
            if (l.maxPrice() != null && l.maxPrice().compareTo(l.price()) > 0) {
                int off = l.maxPrice().subtract(l.price()).multiply(BigDecimal.valueOf(100))
                        .divide(l.maxPrice(), 0, RoundingMode.HALF_UP).intValue();
                summary.append(" (MRP ").append(rupees(l.maxPrice())).append(", ").append(off).append("% off)");
            }
            summary.append(l.inStock() ? " · In stock" : " · Out of stock").append(". ");
        } else if (!l.orderable()) {
            summary.append("Coming soon. ");
        }
        if (IN_HOUSE_BRAND.equals(l.brand())) summary.append("Designed & made in-house by Villpo. ");
        summary.append(cut(l.description(), 200));
        String description = cut(summary.toString().trim(), 300);
        String image = l.image();

        StringBuilder h = new StringBuilder(2048);
        h.append("<!doctype html><html lang=\"en-IN\"><head><meta charset=\"utf-8\">")
                .append("<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">")
                .append("<title>").append(esc(title)).append(" | ").append(STORE).append("</title>")
                .append(meta("name", "description", description))
                .append("<link rel=\"canonical\" href=\"").append(esc(url)).append("\">")
                .append(meta("property", "og:type", "product"))
                .append(meta("property", "og:site_name", STORE))
                .append(meta("property", "og:locale", "en_IN"))
                .append(meta("property", "og:title", title))
                .append(meta("property", "og:description", description))
                .append(meta("property", "og:url", url));
        if (image != null) {
            h.append(meta("property", "og:image", image))
                    .append(meta("property", "og:image:secure_url", image))
                    .append(meta("property", "og:image:alt", l.title()));
        }
        if (priced) {
            h.append(meta("property", "product:price:amount", l.price().setScale(2, RoundingMode.HALF_UP).toPlainString()))
                    .append(meta("property", "product:price:currency", "INR"))
                    .append(meta("property", "product:availability", l.inStock() ? "in stock" : "out of stock"))
                    .append(meta("property", "product:condition", "new"));
        }
        if (l.brand() != null) h.append(meta("property", "product:brand", l.brand()));
        h.append(meta("name", "twitter:card", image != null ? "summary_large_image" : "summary"))
                .append(meta("name", "twitter:title", title))
                .append(meta("name", "twitter:description", description));
        if (image != null) h.append(meta("name", "twitter:image", image));
        h.append(redirectHead(url)).append("</head><body><p><a href=\"").append(esc(url)).append("\">")
                .append(esc(title)).append("</a></p></body></html>");
        return h.toString();
    }

    private String redirectPage(String url) {
        return "<!doctype html><html lang=\"en-IN\"><head><meta charset=\"utf-8\"><title>" + STORE + "</title>"
                + meta("name", "robots", "noindex") + redirectHead(url) + "</head><body><p><a href=\"" + esc(url)
                + "\">Continue to " + STORE + "</a></p></body></html>";
    }

    /** People are sent on to the store page; crawlers read the tags above. */
    private static String redirectHead(String url) {
        return "<meta http-equiv=\"refresh\" content=\"0;url=" + esc(url) + "\">"
                + "<script>location.replace(" + jsString(url) + ")</script>";
    }

    // ---- sitemap ----

    public String sitemap() {
        Map<String, SitemapEntry> entries = new LinkedHashMap<>();
        STATIC_PAGES.forEach(path -> entries.put(path, new SitemapEntry(path, null, new LinkedHashSet<>())));
        Set<Long> categories = new LinkedHashSet<>();
        for (Product p : products.findByIsActiveTrue()) {
            if (!Boolean.TRUE.equals(p.getCatalogHidden()) && p.getCategory() != null) categories.add(p.getCategory().getCategoryId().longValue());
        }
        categories.forEach(id -> entries.put("/search?category=" + id, new SitemapEntry("/search?category=" + id, null, new LinkedHashSet<>())));
        for (Listing l : listings()) {
            // Every variant of an in-house product shares one page; its photos are listed on that page.
            String path = l.groupId() != null ? l.path().replaceFirst("\\?.*$", "") : l.path();
            SitemapEntry entry = entries.computeIfAbsent(path, p -> new SitemapEntry(p, l.updated(), new LinkedHashSet<>()));
            entry.images().addAll(l.images());
            if (l.updated() != null && (entry.updated() == null || l.updated().isAfter(entry.updated()))) {
                entries.put(path, new SitemapEntry(path, l.updated(), entry.images()));
            }
        }
        for (String slug : new LinkedHashSet<>(innovations.links().values())) {
            entries.putIfAbsent("/innovation/" + slug, new SitemapEntry("/innovation/" + slug, null, new LinkedHashSet<>()));
        }

        StringBuilder x = new StringBuilder(8192);
        x.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n")
                .append("<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\" xmlns:image=\"http://www.google.com/schemas/sitemap-image/1.1\">\n");
        for (SitemapEntry e : entries.values()) {
            x.append("<url><loc>").append(esc(site + e.path())).append("</loc>");
            if (e.updated() != null) x.append("<lastmod>").append(e.updated().toLocalDate()).append("</lastmod>");
            e.images().stream().limit(10).forEach(img -> x.append("<image:image><image:loc>").append(esc(img)).append("</image:loc></image:image>"));
            x.append("</url>\n");
        }
        return x.append("</urlset>\n").toString();
    }

    private record SitemapEntry(String path, LocalDateTime updated, Set<String> images) {
    }

    // ---- Google Merchant Center feed ----

    public String merchantFeed() {
        StringBuilder x = new StringBuilder(16384);
        x.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n")
                .append("<rss version=\"2.0\" xmlns:g=\"http://base.google.com/ns/1.0\"><channel>\n")
                .append("<title>").append(STORE).append("</title><link>").append(esc(site + "/")).append("</link>")
                .append("<description>Electronic components and in-house electronics from ").append(STORE).append(", India.</description>\n");
        // Delivery is a flat charge per state; advertise the standard one (states with their own price pay that instead).
        String shippingPrice = money(delivery.standardCharge()) + " INR";
        for (Listing l : listings()) {
            if (!l.orderable() || l.price() == null || l.price().signum() <= 0 || l.image() == null) continue;
            x.append("<item>")
                    .append(tag("g:id", String.valueOf(l.productId())))
                    .append(tag("title", cut(l.title(), 150)))
                    .append(tag("description", cut(l.description().isBlank() ? l.title() : l.description(), 5000)))
                    .append(tag("link", site + l.path()))
                    .append(tag("g:image_link", l.image()));
            l.images().stream().skip(1).limit(10).forEach(img -> x.append(tag("g:additional_image_link", img)));
            x.append(tag("g:availability", l.inStock() ? "in_stock" : "out_of_stock"))
                    .append(tag("g:price", money(l.price()) + " INR"))
                    .append(tag("g:condition", "new"));
            if (l.brand() != null) x.append(tag("g:brand", l.brand()));
            x.append(tag("g:identifier_exists", "no"));
            if (l.category() != null) x.append(tag("g:product_type", l.category()));
            if (l.groupId() != null) x.append(tag("g:item_group_id", String.valueOf(l.groupId())));
            l.attributes().forEach((k, v) -> x.append(tag("g:" + k, v)));
            if (l.weightKg() != null && l.weightKg().signum() > 0) {
                x.append(tag("g:shipping_weight", l.weightKg().stripTrailingZeros().toPlainString() + " kg"));
            }
            x.append("<g:shipping><g:country>IN</g:country>")
                    .append(tag("g:price", shippingPrice))
                    .append("</g:shipping>");
            x.append("</item>\n");
        }
        return x.append("</channel></rss>\n").toString();
    }

    // ---- helpers ----

    private static String large(UploadResponse u) {
        if (u == null) return null;
        return u.largeUrl() != null ? u.largeUrl() : u.mediumUrl() != null ? u.mediumUrl() : u.thumbnailUrl();
    }

    private static String large(Map<String, Object> image) {
        if (image == null) return null;
        for (String key : List.of("largeUrl", "mediumUrl", "thumbnailUrl")) {
            if (image.get(key) != null) return image.get(key).toString();
        }
        return null;
    }

    private static Long asLong(Object value) {
        return value == null ? null : ((Number) value).longValue();
    }

    /** Markdown description to plain text for meta tags and feeds. */
    static String plain(String text) {
        if (text == null) return "";
        return text.replaceAll("!\\[[^\\]]*\\]\\([^)]*\\)", " ")
                .replaceAll("\\[([^\\]]*)\\]\\([^)]*\\)", "$1")
                .replaceAll("[*_`#>|]+", " ")
                .replaceAll("(?m)^\\s*([-+]|\\d+\\.)\\s+", " ")
                .replaceAll("\\s+", " ")
                .trim();
    }

    static String cut(String text, int max) {
        if (text == null || text.length() <= max) return text == null ? "" : text;
        String cut = text.substring(0, max - 1);
        int space = cut.lastIndexOf(' ');
        if (space > max * 0.6) cut = cut.substring(0, space);
        return cut.replaceAll("[\\s,.;:–-]+$", "") + "…";
    }

    /** Indian format: 17599 → ₹17,599 and 100000.5 → ₹1,00,000.50. */
    static String rupees(BigDecimal value) {
        String[] parts = value.setScale(2, RoundingMode.HALF_UP).abs().toPlainString().split("\\.");
        String whole = parts[0];
        StringBuilder grouped = new StringBuilder();
        if (whole.length() <= 3) {
            grouped.append(whole);
        } else {
            String head = whole.substring(0, whole.length() - 3);
            for (int i = 0; i < head.length(); i++) {
                if (i > 0 && (head.length() - i) % 2 == 0) grouped.append(',');
                grouped.append(head.charAt(i));
            }
            grouped.append(',').append(whole.substring(whole.length() - 3));
        }
        return (value.signum() < 0 ? "-" : "") + "₹" + grouped + ("00".equals(parts[1]) ? "" : "." + parts[1]);
    }

    private static String money(BigDecimal value) {
        return value.setScale(2, RoundingMode.HALF_UP).toPlainString();
    }

    private static String meta(String attr, String key, String content) {
        return "<meta " + attr + "=\"" + key + "\" content=\"" + esc(content) + "\">";
    }

    private static String tag(String name, String value) {
        return "<" + name + ">" + esc(value) + "</" + name + ">";
    }

    /** Escapes for HTML attributes, text and XML alike (UTF-8 output, so ₹ and other text stay as is). */
    static String esc(String value) {
        if (value == null) return "";
        StringBuilder out = new StringBuilder(value.length() + 16);
        for (char c : value.toCharArray()) {
            switch (c) {
                case '&' -> out.append("&amp;");
                case '<' -> out.append("&lt;");
                case '>' -> out.append("&gt;");
                case '"' -> out.append("&quot;");
                case '\'' -> out.append("&#39;");
                default -> {
                    // Control characters are not allowed in XML 1.0.
                    if (c >= 0x20 || c == '\n' || c == '\r' || c == '\t') out.append(c);
                }
            }
        }
        return out.toString();
    }

    private static String jsString(String value) {
        StringBuilder out = new StringBuilder("\"");
        for (char c : value.toCharArray()) {
            if (c == '"' || c == '\\' || c == '<' || c == '>' || c == '&' || c < 0x20 || c == ' ' || c == ' ') {
                out.append(String.format("\\u%04x", (int) c));
            } else {
                out.append(c);
            }
        }
        return out.append('"').toString();
    }
}
