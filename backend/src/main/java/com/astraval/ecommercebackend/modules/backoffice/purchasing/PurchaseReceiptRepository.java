package com.astraval.ecommercebackend.modules.backoffice.purchasing;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;
public interface PurchaseReceiptRepository extends JpaRepository<PurchaseReceipt,Long> { Optional<PurchaseReceipt> findByRequestKey(String key); List<PurchaseReceipt> findByPurchaseOrderIdOrderByIdDesc(Long id); }
