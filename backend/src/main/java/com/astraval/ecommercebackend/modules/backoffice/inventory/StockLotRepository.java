package com.astraval.ecommercebackend.modules.backoffice.inventory;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
public interface StockLotRepository extends JpaRepository<StockLot,Long> {
    List<StockLot> findByProductIdOrderByIdAsc(Long productId);
}
