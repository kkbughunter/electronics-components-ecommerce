package com.astraval.ecommercebackend.modules.eliteshopper;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EliteShopperPrizeRepository extends JpaRepository<EliteShopperPrize, Long> {
    List<EliteShopperPrize> findByEventIdOrderByPositionAsc(Long eventId);
    void deleteByEventId(Long eventId);
}
