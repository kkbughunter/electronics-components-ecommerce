package com.astraval.ecommercebackend.modules.payment;

import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import com.astraval.ecommercebackend.common.util.*;

@RestController
@RequestMapping("/api/payments/cashfree")
public class CashfreePaymentController {
    private final CashfreePaymentService service;
    private final com.astraval.ecommercebackend.modules.checkout.CheckoutService checkouts;
    public CashfreePaymentController(CashfreePaymentService service, com.astraval.ecommercebackend.modules.checkout.CheckoutService checkouts) { this.service = service; this.checkouts=checkouts; }
    public record CreateRequest(@NotNull @Positive Long orderId) {}
    public record VerifyRequest(@NotNull @Positive Long orderId, @NotBlank String gatewayOrderId) {}

    @PostMapping("/order")
    public ApiResponse<CashfreePaymentService.CashfreeOrderResponse> create(@Valid @RequestBody CreateRequest request) {
        return ApiResponseFactory.ok(service.create(request.orderId()), "Cashfree payment session created");
    }
    @PostMapping("/verify")
    public ApiResponse<CashfreePaymentService.VerificationResponse> verify(@Valid @RequestBody VerifyRequest request) {
        return ApiResponseFactory.ok(service.verify(request.orderId(), request.gatewayOrderId()), "Payment status checked");
    }
    @PostMapping("/webhook")
    public ApiResponse<CashfreePaymentService.VerificationResponse> webhook(
            @RequestHeader(name = "x-webhook-signature", required = false) String signature,
            @RequestHeader(name = "x-webhook-timestamp", required = false) String timestamp,
            @RequestBody String payload) {
        if (checkouts.cashfreeWebhook(signature, timestamp, payload)) {
            return ApiResponseFactory.ok(new CashfreePaymentService.VerificationResponse(false, "PROCESSED"), "Checkout payment checked");
        }
        return ApiResponseFactory.ok(service.webhook(signature, timestamp, payload), "Webhook processed");
    }
}
