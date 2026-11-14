package com.astraval.ecommercebackend.modules.checkout;

import java.util.List;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;
import com.astraval.ecommercebackend.common.util.*;
import com.astraval.ecommercebackend.modules.cart.dto.CartCheckoutResponse;
import com.astraval.ecommercebackend.modules.cart.CartService;
import com.astraval.ecommercebackend.modules.cart.dto.CheckoutCartRequest;
import jakarta.validation.Valid;

@RestController
public class CheckoutController {
    private final CheckoutService service;
    private final CartService carts;
    public CheckoutController(CheckoutService service, CartService carts) { this.service=service; this.carts=carts; }
    @PostMapping("/api/checkout/reserve")
    public ApiResponse<CartCheckoutResponse> reserve(@Valid @RequestBody CheckoutCartRequest request) {
        return ApiResponseFactory.ok(carts.checkout(request), "Inventory reserved for 12 minutes and payment initiated");
    }
    @GetMapping("/api/checkout/pending")
    public ApiResponse<List<CartCheckoutResponse>> pending() { return ApiResponseFactory.ok(service.pending(), "Pending checkouts"); }
    @GetMapping("/api/checkout/{id}")
    public ApiResponse<CartCheckoutResponse> get(@PathVariable String id) { return ApiResponseFactory.ok(service.get(id), "Checkout status"); }
    @PostMapping("/api/checkout/{id}/verify")
    public ApiResponse<CartCheckoutResponse> verify(@PathVariable String id) { return ApiResponseFactory.ok(service.verify(id), "Payment status checked"); }
    @PostMapping("/api/checkout/{id}/close")
    public ApiResponse<CartCheckoutResponse> close(@PathVariable String id) { return ApiResponseFactory.ok(service.close(id), "Checkout checked and closed if unpaid"); }
    @GetMapping("/api/backoffice/checkout-reviews") @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')")
    public ApiResponse<List<CheckoutService.Review>> reviews() { return ApiResponseFactory.ok(service.reviews(), "Paid checkouts awaiting fulfillment"); }
    @PostMapping("/api/backoffice/checkout-reviews/{id}/retry") @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')")
    public ApiResponse<CartCheckoutResponse> retry(@PathVariable String id) { return ApiResponseFactory.ok(service.retry(id), "Fulfillment retried"); }
}
