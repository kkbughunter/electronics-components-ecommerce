package com.astraval.ecommercebackend.modules.customer;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface CustomerRepository extends JpaRepository<Customer, Long> {

    Optional<Customer> findByUserUserId(Long userId);

    Optional<Customer> findByUserUserIdAndIsActiveTrue(Long userId);

    /**
     * Admin search by name, email or phone. {@code pattern} is a lower-case %contains% pattern for names and emails;
     * {@code digits} is a %contains% pattern for phone numbers, used only when {@code useDigits} is true.
     */
    @Query("""
            select distinct c from Customer c
            left join c.user u
            left join c.billingAddress b
            left join c.shippingAddress s
            where lower(coalesce(c.firstName, '')) like :pattern
               or lower(coalesce(c.lastName, '')) like :pattern
               or lower(concat(coalesce(c.firstName, ''), ' ', coalesce(c.lastName, ''))) like :pattern
               or lower(coalesce(u.email, '')) like :pattern
               or lower(coalesce(c.contactEmail, '')) like :pattern
               or (:useDigits = true and (
                    coalesce(u.phoneNumber, '') like :digits
                    or coalesce(b.phoneNumber, '') like :digits
                    or coalesce(s.phoneNumber, '') like :digits))
            order by c.createdAt desc
            """)
    List<Customer> searchAdmin(@Param("pattern") String pattern,
                               @Param("useDigits") boolean useDigits,
                               @Param("digits") String digits,
                               Pageable pageable);

    @Query("select c.createdAt from Customer c where c.createdAt >= :since")
    List<LocalDateTime> findCreatedAtSince(@Param("since") LocalDateTime since);
}
