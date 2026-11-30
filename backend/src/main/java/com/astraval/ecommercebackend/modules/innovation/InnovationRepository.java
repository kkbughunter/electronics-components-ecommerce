package com.astraval.ecommercebackend.modules.innovation;
import org.springframework.data.jpa.repository.*;
import java.util.*;
public interface InnovationRepository extends JpaRepository<InnovationProject,Long> {
    Optional<InnovationProject> findBySlugAndPublishedTrue(String slug);
    Optional<InnovationProject> findByProductProductIdAndPublishedTrue(Long productId);
    boolean existsBySlugAndIdNot(String slug, Long id);
    boolean existsByProductProductIdAndIdNot(Long productId, Long id);
    @Query("select i from InnovationProject i join fetch i.product where i.published=true and i.product.isActive=true")
    List<InnovationProject> findPublic();
    @Query("select i from InnovationProject i join fetch i.product order by i.updatedAt desc")
    List<InnovationProject> findAdmin();
}
