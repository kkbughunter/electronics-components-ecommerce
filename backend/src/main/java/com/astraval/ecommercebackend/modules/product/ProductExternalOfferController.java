package com.astraval.ecommercebackend.modules.product;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.astraval.ecommercebackend.common.util.ApiResponse;
import com.astraval.ecommercebackend.common.util.ApiResponseFactory;

@RestController
public class ProductExternalOfferController {
    private final ProductExternalOfferService service;

    public ProductExternalOfferController(ProductExternalOfferService service) {
        this.service = service;
    }

    @GetMapping("/api/products/{productId}/external-offers")
    public ResponseEntity<ApiResponse<List<ProductExternalOfferService.View>>> publicOffers(@PathVariable Long productId) {
        return ResponseEntity.ok(ApiResponseFactory.ok(service.publicOffers(productId), "External offers fetched successfully"));
    }

    @GetMapping("/api/admin/products/{productId}/external-offers")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<List<ProductExternalOfferService.View>>> adminOffers(@PathVariable Long productId) {
        return ResponseEntity.ok(ApiResponseFactory.ok(service.adminOffers(productId), "External offers fetched successfully"));
    }

    @PostMapping("/api/admin/products/{productId}/external-offers")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<ProductExternalOfferService.View>> create(@PathVariable Long productId,
            @RequestBody ProductExternalOfferService.Input input) {
        return ResponseEntity.status(201).body(ApiResponseFactory.created(service.save(productId, null, input), "External offer added successfully"));
    }

    @PutMapping("/api/admin/products/{productId}/external-offers/{offerId}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<ProductExternalOfferService.View>> update(@PathVariable Long productId,
            @PathVariable Long offerId, @RequestBody ProductExternalOfferService.Input input) {
        return ResponseEntity.ok(ApiResponseFactory.ok(service.save(productId, offerId, input), "External offer updated successfully"));
    }

    @DeleteMapping("/api/admin/products/{productId}/external-offers/{offerId}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long productId, @PathVariable Long offerId) {
        service.delete(productId, offerId);
        return ResponseEntity.ok(ApiResponseFactory.softDelete("External offer deleted successfully"));
    }
}
