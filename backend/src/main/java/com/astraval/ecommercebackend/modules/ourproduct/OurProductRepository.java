package com.astraval.ecommercebackend.modules.ourproduct;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface OurProductRepository extends JpaRepository<OurProduct, Long> {

    boolean existsByProductProductIdAndIdNot(Long productId, Long id);

    @Query("select o from OurProduct o join fetch o.product p left join fetch p.category "
            + "where o.published = true and p.isActive = true and p.productId = :productId")
    Optional<OurProduct> findPublicByProductId(Long productId);

    @Query("select o from OurProduct o join fetch o.product p left join fetch p.category "
            + "where o.published = true and p.isActive = true")
    List<OurProduct> findPublic();

    @Query("select o from OurProduct o join fetch o.product p left join fetch p.category order by o.updatedAt desc")
    List<OurProduct> findAdmin();
}
