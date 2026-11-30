package com.astraval.ecommercebackend.modules.backoffice.purchasing;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;
public interface PurchaseOrderRepository extends JpaRepository<PurchaseOrder,Long> {
    Optional<PurchaseOrder> findByCreationRequestKey(String key);
    @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE) @Query("select p from PurchaseOrder p where p.id=:id") Optional<PurchaseOrder> lock(@Param("id") Long id);
    @EntityGraph(attributePaths="items") List<PurchaseOrder> findByVendorIdOrderByIdDesc(Long vendorId);
    @Query("select distinct p from PurchaseOrder p left join fetch p.items where exists (select i.id from PurchaseOrder p2 join p2.items i where p2.id=p.id and i.productId=:productId)")
    List<PurchaseOrder> findForProduct(@Param("productId") Long productId);
}
