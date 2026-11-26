package com.astraval.ecommercebackend.modules.backoffice.customer;
import java.util.*;import org.springframework.data.jpa.repository.JpaRepository;
public interface CustomerPriceHistoryRepository extends JpaRepository<CustomerPriceHistory,Long>{List<CustomerPriceHistory> findTop100ByProductIdOrderByIdDesc(Long productId);}
