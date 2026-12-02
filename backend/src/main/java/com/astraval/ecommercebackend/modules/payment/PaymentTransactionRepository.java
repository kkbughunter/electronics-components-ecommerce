package com.astraval.ecommercebackend.modules.payment;

import java.util.List;
import java.util.Optional;
import java.time.LocalDateTime;
import java.util.Collection;

import com.astraval.ecommercebackend.modules.order.OrderStatus;
import com.astraval.ecommercebackend.modules.order.PaymentStatus;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, Long> {
    @org.springframework.data.jpa.repository.Query("select p from PaymentTransaction p join fetch p.order o where o.createdDt >= :start and o.createdDt < :end")
    List<PaymentTransaction> findForFinance(@org.springframework.data.repository.query.Param("start") LocalDateTime start,
        @org.springframework.data.repository.query.Param("end") LocalDateTime end);
    @org.springframework.data.jpa.repository.Query("select p.order.orderId from PaymentTransaction p where p.gateway = :gateway and p.gatewayOrderId = :id")
    Optional<Long> findOrderIdForGateway(@org.springframework.data.repository.query.Param("gateway") PaymentGateway gateway,
            @org.springframework.data.repository.query.Param("id") String id);

    Optional<PaymentTransaction> findByGatewayAndGatewayOrderId(PaymentGateway gateway, String gatewayOrderId);

    Optional<PaymentTransaction> findByGatewayAndGatewayPaymentId(PaymentGateway gateway, String gatewayPaymentId);

    List<PaymentTransaction> findByOrderOrderIdOrderByCreatedDtDesc(Long orderId);

    long countByOrderOrderId(Long orderId);

    @org.springframework.data.jpa.repository.Query("""
            select distinct p from PaymentTransaction p
            join fetch p.order o
            join fetch o.user u
            where p.status in :successStatuses
              and o.paymentStatus = :paidStatus
              and o.status not in :excludedStatuses
              and p.createdDt <= :latestCreatedAt
            """)
    List<PaymentTransaction> findEliteShopperCandidates(
            @org.springframework.data.repository.query.Param("successStatuses") Collection<PaymentTransactionStatus> successStatuses,
            @org.springframework.data.repository.query.Param("paidStatus") PaymentStatus paidStatus,
            @org.springframework.data.repository.query.Param("excludedStatuses") Collection<OrderStatus> excludedStatuses,
            @org.springframework.data.repository.query.Param("latestCreatedAt") LocalDateTime latestCreatedAt);
}
