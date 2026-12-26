package com.astraval.ecommercebackend.modules.checkout;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import com.astraval.ecommercebackend.common.util.ApiResponseFactory;

@RestController
public class GatewayFeeController {
    private final GatewayFeeService fees;
    public GatewayFeeController(GatewayFeeService fees) { this.fees = fees; }

    @PostMapping("/api/admin/orders/{orderId}/payment/refresh-fees")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public Object refresh(@PathVariable Long orderId) {
        return ApiResponseFactory.ok(fees.refresh(orderId), "Payment fees refreshed");
    }
}
