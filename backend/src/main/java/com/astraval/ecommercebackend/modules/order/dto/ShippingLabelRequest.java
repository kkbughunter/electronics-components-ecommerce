package com.astraval.ecommercebackend.modules.order.dto;

import java.util.List;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

public record ShippingLabelRequest(
        @NotEmpty(message = "Select at least one order to print labels") List<@NotNull(message = "Order id is required") Long> orderIds) {}
