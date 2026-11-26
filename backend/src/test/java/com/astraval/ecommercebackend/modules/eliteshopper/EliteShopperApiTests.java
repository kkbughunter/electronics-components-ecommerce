package com.astraval.ecommercebackend.modules.eliteshopper;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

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
}
