package com.astraval.ecommercebackend.modules.coupon;

import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import com.astraval.ecommercebackend.common.exception.UnauthorizedException;
import com.astraval.ecommercebackend.common.util.*;
import com.astraval.ecommercebackend.modules.coupon.dto.CouponDtos.*;

@RestController
@RequestMapping("/api/admin/coupons")
@PreAuthorize("hasRole('SUPER_ADMIN')")
public class CouponController {
    private final CouponService service;
    private final SecurityUtil security;

    public CouponController(CouponService service, SecurityUtil security) {
        this.service = service; this.security = security;
    }

    @GetMapping
    public ApiResponse<List<CouponResponse>> list() {
        return ApiResponseFactory.ok(service.list(), "Free-delivery coupons");
    }

    @PostMapping
    public ResponseEntity<ApiResponse<CouponResponse>> create(@RequestBody UpsertRequest input) {
        var coupon = service.create(input, actor());
        return ResponseEntity.status(201).body(ApiResponseFactory.created(service.response(coupon), "Coupon created"));
    }

    @PutMapping("/{id}")
    public ApiResponse<CouponResponse> update(@PathVariable Long id, @RequestBody UpsertRequest input) {
        return ApiResponseFactory.ok(service.response(service.update(id, input, actor())), "Coupon updated");
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    private Long actor() {
        try { return Long.valueOf(security.getCurrentSub()); }
        catch (Exception ex) { throw new UnauthorizedException("Administrator identity is required"); }
    }
}
