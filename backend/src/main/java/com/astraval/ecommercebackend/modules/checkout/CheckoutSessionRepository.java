package com.astraval.ecommercebackend.modules.checkout;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.*;
import jakarta.persistence.LockModeType;
import com.astraval.ecommercebackend.modules.payment.PaymentGateway;

public interface CheckoutSessionRepository extends JpaRepository<CheckoutSession, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from CheckoutSession s where s.id = :id")
    Optional<CheckoutSession> lockById(String id);
    Optional<CheckoutSession> findByGatewayAndGatewayOrderId(PaymentGateway gateway, String gatewayOrderId);
    List<CheckoutSession> findByUserIdAndStatusInOrderByCreatedAtDesc(Long userId, List<String> statuses);
    List<CheckoutSession> findTop100ByStatusOrderByCreatedAtAsc(String status);
}
