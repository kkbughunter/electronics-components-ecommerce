package com.astraval.ecommercebackend.modules.cart;

import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface CartRepository extends JpaRepository<Cart, Long> {

    @EntityGraph(attributePaths = { "items", "items.product", "user" })
    Optional<Cart> findByUserUserId(Long userId);

    // Lock only the cart row (not a nullable outer-joined item row on PostgreSQL).
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select c from Cart c where c.user.userId = :userId")
    Optional<Cart> findForUpdate(Long userId);
}
