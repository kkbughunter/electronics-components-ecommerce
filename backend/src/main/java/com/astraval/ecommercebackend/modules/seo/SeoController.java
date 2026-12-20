package com.astraval.ecommercebackend.modules.seo;

import java.util.concurrent.TimeUnit;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/** Public, crawler-facing pages: product share previews, the sitemap and the Google Merchant Center feed. */
@RestController
public class SeoController {
    private static final MediaType XML = MediaType.parseMediaType("application/xml;charset=UTF-8");
    private static final MediaType HTML = MediaType.parseMediaType("text/html;charset=UTF-8");
    private final SeoService seo;

    public SeoController(SeoService seo) {
        this.seo = seo;
    }

    /**
     * The share link for any product (catalog, in-house variant or innovation): link previews get the photo,
     * name and price; people are forwarded to the product page.
     */
    @GetMapping("/api/products/{productId}/share")
    public ResponseEntity<String> share(@PathVariable Long productId) {
        SeoService.SharePage page = seo.share(productId);
        return ResponseEntity.status(page.found() ? HttpStatus.OK : HttpStatus.NOT_FOUND)
                .cacheControl(CacheControl.maxAge(5, TimeUnit.MINUTES).cachePublic())
                .contentType(HTML)
                .body(page.html());
    }

    @GetMapping("/api/seo/sitemap.xml")
    public ResponseEntity<String> sitemap() {
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePublic())
                .contentType(XML).body(seo.sitemap());
    }

    @GetMapping("/api/seo/merchant-feed.xml")
    public ResponseEntity<String> merchantFeed() {
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePublic())
                .contentType(XML).body(seo.merchantFeed());
    }
}
