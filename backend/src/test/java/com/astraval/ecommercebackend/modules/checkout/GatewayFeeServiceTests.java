package com.astraval.ecommercebackend.modules.checkout;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.modules.payment.*;

class GatewayFeeServiceTests {
    private final PaymentTransactionRepository payments = mock(PaymentTransactionRepository.class);
    private final CheckoutGatewayClient gateway = mock(CheckoutGatewayClient.class);
    private final GatewayFeeService service = new GatewayFeeService(payments, gateway);

    private PaymentTransaction paid(PaymentGateway provider, PaymentTransactionStatus status) {
        var payment = new PaymentTransaction();
        payment.setGateway(provider); payment.setStatus(status); payment.setGatewayPaymentId("pay_ABC123");
        payment.setGatewayFee(BigDecimal.ZERO); payment.setGatewayFeeGst(BigDecimal.ZERO);
        return payment;
    }

    @Test void storesTheFeeRazorpayReportsLater() {
        var payment = paid(PaymentGateway.RAZORPAY, PaymentTransactionStatus.SUCCESS);
        when(payments.findByOrderOrderIdOrderByCreatedDtDesc(5L)).thenReturn(List.of(payment));
        when(gateway.razorpayFees("pay_ABC123")).thenReturn(new CheckoutGatewayClient.PaidPayment("pay_ABC123", new BigDecimal("104.32"), new BigDecimal("15.91")));
        var fees = service.refresh(5L);
        assertThat(fees.reported()).isTrue();
        assertThat(payment.getGatewayFee()).isEqualByComparingTo("104.32");
        assertThat(payment.getGatewayFeeGst()).isEqualByComparingTo("15.91");
    }

    @Test void keepsStoredValuesWhileRazorpayHasNoFee() {
        var payment = paid(PaymentGateway.RAZORPAY, PaymentTransactionStatus.SUCCESS);
        when(payments.findByOrderOrderIdOrderByCreatedDtDesc(5L)).thenReturn(List.of(payment));
        when(gateway.razorpayFees("pay_ABC123")).thenReturn(new CheckoutGatewayClient.PaidPayment("pay_ABC123", null, null));
        assertThat(service.refresh(5L).reported()).isFalse();
        assertThat(payment.getGatewayFee()).isEqualByComparingTo("0");
    }

    @Test void refusesOrdersWithoutACompletedRazorpayPayment() {
        when(payments.findByOrderOrderIdOrderByCreatedDtDesc(5L)).thenReturn(List.of(
            paid(PaymentGateway.RAZORPAY, PaymentTransactionStatus.FAILED), paid(PaymentGateway.CASHFREE, PaymentTransactionStatus.SUCCESS)));
        assertThatThrownBy(() -> service.refresh(5L)).isInstanceOf(BadRequestException.class);
        verifyNoInteractions(gateway);
    }
}
