package com.astraval.ecommercebackend.modules.eliteshopper;

import java.util.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

public interface EliteShopperEventRepository extends JpaRepository<EliteShopperEvent, Long> {
    Optional<EliteShopperEvent> findBySlug(String slug);
    List<EliteShopperEvent> findAllByOrderByStartAtDesc();
    List<EliteShopperEvent> findByStatus(EliteShopperEventStatus status);
    List<EliteShopperEvent> findByStatusIn(Collection<EliteShopperEventStatus> statuses);
    @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from EliteShopperEvent e where e.id=:id") Optional<EliteShopperEvent> lockById(@Param("id") Long id);
}
