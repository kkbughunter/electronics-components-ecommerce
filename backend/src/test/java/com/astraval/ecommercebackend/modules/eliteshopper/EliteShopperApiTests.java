package com.astraval.ecommercebackend.modules.eliteshopper;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

import com.astraval.ecommercebackend.modules.product.Product;
import com.astraval.ecommercebackend.modules.user.UserRepository;

class EliteShopperApiTests {
    @Test
    void hiddenAmountsAndNamesAreNotExposedToAnonymousVisitors() {
        var event=new EliteShopperEvent(); event.setId(1L); event.setSlug("elite-shopper-2026"); event.setName("Elite Shopper-2026");
        event.setDescription("About"); event.setStartAt(Instant.parse("2026-07-01T00:00:00Z")); event.setEndAt(Instant.parse("2026-12-31T23:59:59Z"));
        event.setStatus(EliteShopperEventStatus.COMPLETED); event.setShowAmounts(false); event.setPublishedAt(Instant.parse("2026-06-01T00:00:00Z"));
        var achievement=new EliteShopperAchievement(); achievement.setEvent(event); achievement.setUserId(5L); achievement.setDisplayName("Ravi Kumar");
        achievement.setValidPaidTotal(new BigDecimal("15300")); achievement.setRankPosition(1); achievement.setPrizePosition(1);
        var events=mock(EliteShopperEventRepository.class);var prizes=mock(EliteShopperPrizeRepository.class);
        var achievements=mock(EliteShopperAchievementRepository.class);var reconciliation=mock(EliteShopperReconciliationService.class);
        when(events.findBySlug("elite-shopper-2026")).thenReturn(java.util.Optional.of(event));
        when(prizes.findByEventIdOrderByPositionAsc(1L)).thenReturn(List.of());
        when(achievements.findByEventIdOrderByRankPositionAsc(1L)).thenReturn(List.of(achievement));
        var service=new EliteShopperQueryService(events,prizes,achievements,reconciliation,mock(UserRepository.class));

        var result=service.get("elite-shopper-2026", null, false);

        assertEquals("Ra*** Ku***",result.leaderboard().getFirst().displayName());
        assertNull(result.leaderboard().getFirst().amount());
        assertNull(result.myStanding());
    }

    @Test
    void authenticatedShopperWithoutPaidOrdersGetsZeroProgressInsteadOfGuestState() {
        var event=new EliteShopperEvent(); event.setId(1L); event.setSlug("elite-shopper-2026"); event.setName("Elite Shopper-2026");
        event.setDescription("About"); event.setStartAt(Instant.parse("2026-07-01T00:00:00Z")); event.setEndAt(Instant.parse("2026-12-31T23:59:59Z"));
        event.setStatus(EliteShopperEventStatus.COMPLETED); event.setShowAmounts(false); event.setPublishedAt(Instant.parse("2026-06-01T00:00:00Z"));
        var product=mock(Product.class); when(product.getProductId()).thenReturn(10L); when(product.getName()).thenReturn("Sensor");
        var thirdPrize=new EliteShopperPrize(); thirdPrize.setPosition(3); thirdPrize.setQualifyingAmount(new BigDecimal("10000")); thirdPrize.setProduct(product);
        var events=mock(EliteShopperEventRepository.class);var prizes=mock(EliteShopperPrizeRepository.class);
        var achievements=mock(EliteShopperAchievementRepository.class);var reconciliation=mock(EliteShopperReconciliationService.class);
        when(events.findBySlug("elite-shopper-2026")).thenReturn(java.util.Optional.of(event));
        when(prizes.findByEventIdOrderByPositionAsc(1L)).thenReturn(List.of(thirdPrize));
        when(achievements.findByEventIdOrderByRankPositionAsc(1L)).thenReturn(List.of());
        var service=new EliteShopperQueryService(events,prizes,achievements,reconciliation,mock(UserRepository.class));

        var result=service.get("elite-shopper-2026", 99L, false);

        assertNotNull(result.myStanding());
        assertEquals(0,result.myStanding().rank());
        assertEquals(0,new BigDecimal("0.00").compareTo(result.myStanding().amount()));
        assertEquals(3,result.myStanding().nextPrizePosition());
        assertEquals(0,new BigDecimal("10000.00").compareTo(result.myStanding().remainingAmount()));
    }
}
