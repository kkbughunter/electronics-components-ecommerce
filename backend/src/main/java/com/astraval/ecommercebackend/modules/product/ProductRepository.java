package com.astraval.ecommercebackend.modules.product;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ProductRepository extends JpaRepository<Product, Long>, ProductSearchRepository {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Product p where p.productId = :id")
    java.util.Optional<Product> findForStockUpdate(@Param("id") Long id);
    long countByCategoryCategoryId(Integer categoryId);


    List<Product> findByIsActiveTrue();
    Page<Product> findByIsActiveTrue(Pageable pageable);
    
    List<Product> findByCategoryCategoryId(Integer categoryId);
    Page<Product> findByCategoryCategoryId(Integer categoryId, Pageable pageable);
    
    List<Product> findByCategoryCategoryIdAndIsActiveTrue(Integer categoryId);
    Page<Product> findByCategoryCategoryIdAndIsActiveTrue(Integer categoryId, Pageable pageable);

    List<Product> findByCategoryCategoryIdIn(List<Integer> categoryIds);

    List<Product> findByCategoryCategoryIdInAndIsActiveTrue(List<Integer> categoryIds);
}
