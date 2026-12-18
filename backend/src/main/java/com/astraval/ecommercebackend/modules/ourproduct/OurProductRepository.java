package com.astraval.ecommercebackend.modules.ourproduct;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface OurProductRepository extends JpaRepository<OurProduct, Long> {

    boolean existsByProductProductId(Long productId);

    @Query("select o from OurProduct o join fetch o.product p left join fetch p.category where o.id = :id")
    Optional<OurProduct> findWithProduct(Long id);

    @Query("select o from OurProduct o join fetch o.product p left join fetch p.category where p.productId = :productId")
    Optional<OurProduct> findByAnchorProductId(Long productId);

    /** Published pages; the service drops those without a sellable variant. */
    @Query("select o from OurProduct o join fetch o.product p left join fetch p.category where o.published = true")
    List<OurProduct> findPublic();

    @Query("select o from OurProduct o join fetch o.product p left join fetch p.category order by o.updatedAt desc")
    List<OurProduct> findAdmin();
}
