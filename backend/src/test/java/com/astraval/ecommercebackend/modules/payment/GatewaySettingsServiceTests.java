package com.astraval.ecommercebackend.modules.payment;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import java.util.Optional;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import com.astraval.ecommercebackend.common.exception.BadRequestException;

class GatewaySettingsServiceTests {
    private final GatewaySettingRepository repository = mock(GatewaySettingRepository.class);
    private final RazorpayProperties razorpay = new RazorpayProperties();
    private final CashfreeProperties cashfree = new CashfreeProperties();

    @Test void missingCredentialsAreNotAvailableAndCannotBeEnabled() {
        var service = new GatewaySettingsService(repository, razorpay, cashfree);
        assertTrue(service.available().isEmpty());
        assertFalse(service.list().get(1).configured());
        assertThrows(BadRequestException.class, () -> service.update(PaymentGateway.CASHFREE, true));
        verify(repository, never()).save(any());
    }

    @Test void bothGatewaysCanBeAvailableAndDisabledGatewayIsRejected() {
        razorpay.setKeyId("test-id"); razorpay.setKeySecret("test-secret");
        cashfree.setClientId("test-id"); cashfree.setClientSecret("test-secret");
        var setting = new GatewaySetting();
        setting.setGateway(PaymentGateway.CASHFREE); setting.setEnabled(true);
        when(repository.findById(PaymentGateway.CASHFREE)).thenReturn(Optional.of(setting));
        var service = new GatewaySettingsService(repository, razorpay, cashfree);
        assertEquals(2, service.available().size());
        setting.setEnabled(false);
        assertThrows(BadRequestException.class, () -> service.requireAvailable(PaymentGateway.CASHFREE));
        assertEquals(1, service.available().size());
    }

    @Test void customerFeeUsesGatewayRateAndFinancialRounding() {
        var service = new GatewaySettingsService(repository, razorpay, cashfree);

        assertEquals(new BigDecimal("1.95"), service.feePercentage(PaymentGateway.CASHFREE));
        assertEquals(new BigDecimal("2.00"), service.feePercentage(PaymentGateway.RAZORPAY));
        assertEquals(new BigDecimal("19.50"), service.customerFee(PaymentGateway.CASHFREE, new BigDecimal("1000.00")));
        assertEquals(new BigDecimal("2.47"), service.customerFee(PaymentGateway.RAZORPAY, new BigDecimal("123.45")));
    }
}
