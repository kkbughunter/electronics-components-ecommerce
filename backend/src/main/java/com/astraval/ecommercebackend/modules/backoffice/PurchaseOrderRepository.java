package com.astraval.ecommercebackend.modules.backoffice;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;
public interface PurchaseOrderRepository extends JpaRepository<PurchaseOrder,Long> { @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE) @Query("select p from PurchaseOrder p where p.id=:id") Optional<PurchaseOrder> lock(@Param("id") Long id); }
