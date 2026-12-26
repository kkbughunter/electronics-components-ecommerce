package com.astraval.ecommercebackend.modules.checkout;

import java.math.BigDecimal;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.modules.payment.*;

/** Reads Razorpay's fee for an order's payment again, for payments confirmed before Razorpay reported it. */
@Service
public class GatewayFeeService {
    private static final Set<PaymentTransactionStatus> PAID = Set.of(PaymentTransactionStatus.SUCCESS,
            PaymentTransactionStatus.CAPTURED, PaymentTransactionStatus.PAID);
    private final PaymentTransactionRepository payments;
    private final CheckoutGatewayClient gateway;
    public GatewayFeeService(PaymentTransactionRepository payments, CheckoutGatewayClient gateway) {
        this.payments = payments; this.gateway = gateway;
    }

    /** Fees in the stored convention: Razorpay's fee includes its GST, which is also given on its own. */
    public record Fees(BigDecimal gatewayFee, BigDecimal gatewayFeeGst, boolean reported) {}

    @Transactional
    public Fees refresh(Long orderId) {
        var payment = payments.findByOrderOrderIdOrderByCreatedDtDesc(orderId).stream()
                .filter(p -> p.getGateway() == PaymentGateway.RAZORPAY && PAID.contains(p.getStatus()) && p.getGatewayPaymentId() != null)
                .findFirst().orElseThrow(() -> new BadRequestException("This order has no completed Razorpay payment"));
        var fees = gateway.razorpayFees(payment.getGatewayPaymentId());
        if (fees.fee() == null) return new Fees(payment.getGatewayFee(), payment.getGatewayFeeGst(), false);
        payment.setGatewayFee(fees.fee());
        payment.setGatewayFeeGst(fees.feeGst() == null ? BigDecimal.ZERO : fees.feeGst());
        return new Fees(payment.getGatewayFee(), payment.getGatewayFeeGst(), true);
    }
}
