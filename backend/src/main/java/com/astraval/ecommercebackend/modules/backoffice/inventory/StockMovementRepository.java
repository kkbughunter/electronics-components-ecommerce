package com.astraval.ecommercebackend.modules.backoffice.inventory;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;
public interface StockMovementRepository extends JpaRepository<StockMovement,Long> { Optional<StockMovement> findByOperationKey(String key); List<StockMovement> findTop100ByProductIdOrderByIdDesc(Long id); }
