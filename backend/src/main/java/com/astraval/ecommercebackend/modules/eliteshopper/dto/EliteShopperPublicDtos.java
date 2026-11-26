package com.astraval.ecommercebackend.modules.eliteshopper.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import com.astraval.ecommercebackend.modules.eliteshopper.EliteShopperEventStatus;

public final class EliteShopperPublicDtos {
    private EliteShopperPublicDtos() {}
    public record EventSummary(String slug,String name,Instant startAt,Instant endAt,EliteShopperEventStatus status,boolean showAmounts) {}
    public record Prize(int position,BigDecimal threshold,String prizeText,Long productId,String productName,String productPath) {}
    public record Standing(int rank,String displayName,BigDecimal amount,Integer prizePosition) {}
    public record MyStanding(int rank,BigDecimal amount,Integer prizePosition,Integer nextPrizePosition,BigDecimal remainingAmount) {}
    public record EventDetail(String slug,String name,String description,Instant startAt,Instant endAt,EliteShopperEventStatus status,
            boolean showAmounts,List<Prize> prizes,List<Standing> winners,List<Standing> leaderboard,MyStanding myStanding) {}
}
