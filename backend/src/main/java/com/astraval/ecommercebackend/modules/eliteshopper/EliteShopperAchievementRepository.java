package com.astraval.ecommercebackend.modules.eliteshopper;

import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EliteShopperAchievementRepository extends JpaRepository<EliteShopperAchievement, Long> {
    List<EliteShopperAchievement> findByEventIdOrderByRankPositionAsc(Long eventId);
    Optional<EliteShopperAchievement> findByEventIdAndUserId(Long eventId, Long userId);
    void deleteByEventId(Long eventId);
}
