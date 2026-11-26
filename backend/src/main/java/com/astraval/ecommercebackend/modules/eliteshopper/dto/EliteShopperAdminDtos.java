package com.astraval.ecommercebackend.modules.eliteshopper.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import com.astraval.ecommercebackend.modules.eliteshopper.EliteShopperEventStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

public final class EliteShopperAdminDtos {
    private EliteShopperAdminDtos() {}
    public record PrizeInput(@Min(1) @Max(3) int position, @NotNull @DecimalMin("0.01") BigDecimal qualifyingAmount,
            @NotBlank String prizeText, @NotNull Long productId) {}
    public record CreateEventRequest(@NotBlank String name, @NotBlank String description, @NotNull Instant startAt,
            @NotNull Instant endAt, boolean showAmounts, @NotNull @Size(min=3,max=3) List<@Valid PrizeInput> prizes) {}
    public record UpdateEventRequest(@NotBlank String name, @NotBlank String description, @NotNull Instant startAt,
            @NotNull Instant endAt, boolean showAmounts, @NotNull @Size(min=3,max=3) List<@Valid PrizeInput> prizes) {}
    public record PrizeResponse(int position, BigDecimal qualifyingAmount, String prizeText, Long productId, String productName) {}
    public record EventResponse(Long id, String slug, String name, String description, Instant startAt, Instant endAt,
            EliteShopperEventStatus status, boolean showAmounts, Instant publishedAt, List<PrizeResponse> prizes) {}
}
