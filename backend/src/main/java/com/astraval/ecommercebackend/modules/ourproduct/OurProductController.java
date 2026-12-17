package com.astraval.ecommercebackend.modules.ourproduct;

import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.astraval.ecommercebackend.common.util.ApiResponse;
import com.astraval.ecommercebackend.common.util.ApiResponseFactory;

import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@Tag(name = "Our Products", description = "In-house designed and manufactured products")
public class OurProductController {
    private final OurProductService service;

    public OurProductController(OurProductService service) {
        this.service = service;
    }

    @GetMapping("/api/our-products")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> list(@RequestParam(required = false) Integer limit) {
        return ResponseEntity.ok(ApiResponseFactory.ok(service.list(limit), "Our products fetched"));
    }

    @GetMapping("/api/our-products/{productId}")
    public ResponseEntity<ApiResponse<Map<String, Object>>> detail(@PathVariable Long productId) {
        return ResponseEntity.ok(ApiResponseFactory.ok(service.detail(productId), "Our product fetched"));
    }

    @GetMapping("/api/admin/our-products")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<List<Map<String, Object>>>> adminList() {
        return ResponseEntity.ok(ApiResponseFactory.ok(service.adminList(), "Our products fetched"));
    }

    @GetMapping("/api/admin/our-products/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> admin(@PathVariable Long id) {
        return ResponseEntity.ok(ApiResponseFactory.ok(service.admin(id), "Our product fetched"));
    }

    @PostMapping("/api/admin/our-products")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> create(@RequestBody OurProductService.Input input) {
        return ResponseEntity.status(201).body(ApiResponseFactory.created(service.save(null, input), "Our product created"));
    }

    @PutMapping("/api/admin/our-products/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> update(@PathVariable Long id, @RequestBody OurProductService.Input input) {
        return ResponseEntity.ok(ApiResponseFactory.ok(service.save(id, input), "Our product saved"));
    }

    @PatchMapping("/api/admin/our-products/{id}/status")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<Map<String, Object>>> status(@PathVariable Long id, @RequestBody OurProductService.StatusInput input) {
        return ResponseEntity.ok(ApiResponseFactory.ok(service.setStatus(id, input), "Our product status updated"));
    }

    @DeleteMapping("/api/admin/our-products/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.ok(ApiResponseFactory.deleted("Our product removed"));
    }
}
