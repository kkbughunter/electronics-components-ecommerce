package com.astraval.ecommercebackend.modules.innovation;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface InnovationMediaReferenceRepository extends JpaRepository<InnovationMediaReference,Long> {
    boolean existsByUploadUploadId(String id);
    List<InnovationMediaReference> findByProjectId(Long id);
}
