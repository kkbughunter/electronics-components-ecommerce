package com.astraval.ecommercebackend.modules.checkout;

import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Pageable;

public interface CheckoutQueueRepository extends JpaRepository<CheckoutQueueEntry, Long> {
    List<CheckoutQueueEntry> findByCheckoutId(String checkoutId);
    @Query("""
        select coalesce(sum(q.quantity), 0) from CheckoutQueueEntry q
        where q.item.productId = :itemId and q.status = :status
        and (q.expiresAt > :now or exists (select s.id from CheckoutSession s
            where s.id = q.checkoutId and s.status = 'PAID_REVIEW'))
        """)
    Long activeQuantity(@Param("itemId") Long itemId, @Param("status") CheckoutQueueStatus status, @Param("now") LocalDateTime now);

    @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select q from CheckoutQueueEntry q where q.checkoutId = :checkoutId")
    List<CheckoutQueueEntry> lockByCheckoutId(@Param("checkoutId") String checkoutId);

    @Modifying
    @Query("""
        update CheckoutQueueEntry q set q.status = :expired where q.status = :reserved and q.expiresAt <= :now
        and (not exists (select s.id from CheckoutSession s where s.id = q.checkoutId)
          or exists (select s.id from CheckoutSession s where s.id = q.checkoutId and s.status in ('PENDING','CLOSED')))
        """)
    int expire(@Param("reserved") CheckoutQueueStatus reserved, @Param("expired") CheckoutQueueStatus expired, @Param("now") LocalDateTime now);

    @Query("select q from CheckoutQueueEntry q where q.status = :reserved and q.expiresAt <= :now")
    List<CheckoutQueueEntry> findExpired(@Param("reserved") CheckoutQueueStatus reserved, @Param("now") LocalDateTime now, Pageable pageable);

    @Query("""
        select distinct q.checkoutId from CheckoutQueueEntry q
        where q.status = :reserved and q.expiresAt <= :now
        and (:afterId is null or q.checkoutId > :afterId)
        and exists (select s.id from CheckoutSession s where s.id = q.checkoutId and s.status in ('PENDING','CLOSED'))
        order by q.checkoutId
        """)
    List<String> findExpiredCheckoutIds(@Param("reserved") CheckoutQueueStatus reserved,
            @Param("now") LocalDateTime now, @Param("afterId") String afterId, Pageable pageable);
}
