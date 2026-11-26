package com.astraval.ecommercebackend.modules.backoffice.vendor;
import java.util.*;import org.springframework.data.jpa.repository.JpaRepository;
public interface VendorPriceHistoryRepository extends JpaRepository<VendorPriceHistory,Long>{List<VendorPriceHistory> findTop100ByProductIdOrderByIdDesc(Long productId);}
