package com.astraval.ecommercebackend.modules.ourproduct;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface OurProductVariantRepository extends JpaRepository<OurProductVariant, Long> {

    @Query("select v from OurProductVariant v join fetch v.product where v.ourProduct.id in :ids order by v.position, v.id")
    List<OurProductVariant> findByOurProductIds(Collection<Long> ids);

    @Query("select v from OurProductVariant v join fetch v.ourProduct where v.product.productId = :productId")
    Optional<OurProductVariant> findByProductId(Long productId);

    boolean existsByProductProductIdAndOurProductIdNot(Long productId, Long ourProductId);
}
