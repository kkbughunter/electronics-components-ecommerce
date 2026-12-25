package com.astraval.ecommercebackend.modules.order;

import java.util.List;
import java.util.Optional;

import com.astraval.ecommercebackend.modules.customer.dto.CustomerOrderMetrics;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface OrderRepository extends JpaRepository<Order, Long> {
    @Query("select distinct o from Order o left join fetch o.items i left join fetch i.product p left join fetch p.category")
    List<Order> findAllForOverallReport();
    @EntityGraph(attributePaths = { "user" })
    @Query("select o from Order o where :source is null or coalesce(o.source, 'ONLINE') = :source")
    org.springframework.data.domain.Page<Order> findForAdmin(
            @org.springframework.data.repository.query.Param("source") String source,
            org.springframework.data.domain.Pageable pageable);
    @Query("select distinct o from Order o left join fetch o.items i left join fetch i.product where o.createdDt >= :start and o.createdDt < :end")
    List<Order> findForFinance(@org.springframework.data.repository.query.Param("start") java.time.LocalDateTime start,
        @org.springframework.data.repository.query.Param("end") java.time.LocalDateTime end);
    @Query("select distinct o from Order o left join fetch o.items i left join fetch i.product where o.createdDt >= :start and o.createdDt <= :end")
    List<Order> findForVendorAnalytics(@org.springframework.data.repository.query.Param("start") java.time.LocalDateTime start,
        @org.springframework.data.repository.query.Param("end") java.time.LocalDateTime end);
    Optional<Order> findByManualRequestKey(String key);
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select o from Order o where o.orderId = :id")
    Optional<Order> findForPaymentUpdate(@org.springframework.data.repository.query.Param("id") Long id);

    @EntityGraph(attributePaths = { "user" })
    List<Order> findByUserUserIdOrderByCreatedDtDesc(Long userId);

    @EntityGraph(attributePaths = { "items", "user" })
    Optional<Order> findWithDetailsByOrderId(Long orderId);

    @Override
    @EntityGraph(attributePaths = { "user" })
    List<Order> findAll();

    @Query("""
            select new com.astraval.ecommercebackend.modules.customer.dto.CustomerOrderMetrics(
                o.customerId, u.userId, count(o),
                coalesce(sum(case when o.paymentStatus = com.astraval.ecommercebackend.modules.order.PaymentStatus.PAID
                    and o.status not in (
                        com.astraval.ecommercebackend.modules.order.OrderStatus.CANCELLED,
                        com.astraval.ecommercebackend.modules.order.OrderStatus.REFUNDED,
                        com.astraval.ecommercebackend.modules.order.OrderStatus.RETURNED)
                    then o.totalAmount else 0 end), 0))
            from Order o left join o.user u
            group by o.customerId, u.userId
            """)
    List<CustomerOrderMetrics> aggregateCustomerOrderMetrics();

    @Query("""
            select new com.astraval.ecommercebackend.modules.customer.dto.CustomerOrderMetrics(
                o.customerId, u.userId, count(o),
                coalesce(sum(case when o.paymentStatus = com.astraval.ecommercebackend.modules.order.PaymentStatus.PAID
                    and o.status not in (
                        com.astraval.ecommercebackend.modules.order.OrderStatus.CANCELLED,
                        com.astraval.ecommercebackend.modules.order.OrderStatus.REFUNDED,
                        com.astraval.ecommercebackend.modules.order.OrderStatus.RETURNED)
                    then o.totalAmount else 0 end), 0))
            from Order o left join o.user u
            where o.customerId in :customerIds
            group by o.customerId, u.userId
            """)
    List<CustomerOrderMetrics> aggregateCustomerOrderMetricsFor(@Param("customerIds") java.util.Collection<Long> customerIds);
}
