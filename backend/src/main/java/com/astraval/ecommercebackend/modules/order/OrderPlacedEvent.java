package com.astraval.ecommercebackend.modules.order;

import com.astraval.ecommercebackend.modules.order.dto.OrderDetailResponse;

public record OrderPlacedEvent(OrderDetailResponse order) {}
