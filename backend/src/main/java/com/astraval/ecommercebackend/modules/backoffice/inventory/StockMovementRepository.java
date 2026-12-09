package com.astraval.ecommercebackend.modules.backoffice.inventory;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;
public interface StockMovementRepository extends JpaRepository<StockMovement,Long> {
    @Query("select distinct m from StockMovement m left join fetch m.allocations a left join fetch a.lot where m.pieces < 0")
    List<StockMovement> findAllForOverallReport();
    Optional<StockMovement> findByOperationKey(String key);
    List<StockMovement> findTop100ByProductIdOrderByIdDesc(Long id);
    boolean existsByProductIdAndPiecesLessThan(Long productId,int pieces);
    @Query("select distinct m.productId from StockMovement m where m.pieces < 0") List<Long> findConsumedProductIds();
    List<StockMovement> findBySourceAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(String source,java.time.LocalDateTime start,java.time.LocalDateTime end);
}
