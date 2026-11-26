package com.astraval.ecommercebackend.modules.payment;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import java.util.Optional;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.modules.backoffice.company.CompanyDetail;
import com.astraval.ecommercebackend.modules.backoffice.company.CompanyService;

class GatewaySettingsServiceTests {
    private final GatewaySettingRepository repository = mock(GatewaySettingRepository.class);
    private final RazorpayProperties razorpay = new RazorpayProperties();
    private final CashfreeProperties cashfree = new CashfreeProperties();
    private final CompanyService company = mock(CompanyService.class);

    private GatewaySettingsService service(boolean collect, String rate) {
        var detail=new CompanyDetail();detail.setCollectPaymentFee(collect);detail.setPaymentFeePercentage(new BigDecimal(rate));
        when(company.get()).thenReturn(detail);
        return new GatewaySettingsService(repository,razorpay,cashfree,company);
    }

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

    @Test void razorpayFeeAddsGstOnlyToProviderFee() {
        var fee = service(true, "99.00").feeBreakdown(PaymentGateway.RAZORPAY, new BigDecimal("1000.00"));

        assertEquals(new BigDecimal("2.00"), fee.providerRate());
        assertEquals(new BigDecimal("20.00"), fee.providerFee());
        assertEquals(new BigDecimal("18.00"), fee.feeGstRate());
        assertEquals(new BigDecimal("3.60"), fee.providerFeeGst());
        assertEquals(new BigDecimal("23.60"), fee.totalCharge());
    }

    @Test void cashfreeFeeAddsGstOnlyToProviderFeeAndIgnoresCommonPolicy() {
        var fee = service(false, "99.00").feeBreakdown(PaymentGateway.CASHFREE, new BigDecimal("1000.00"));

        assertEquals(new BigDecimal("1.95"), fee.providerRate());
        assertEquals(new BigDecimal("19.50"), fee.providerFee());
        assertEquals(new BigDecimal("18.00"), fee.feeGstRate());
        assertEquals(new BigDecimal("3.51"), fee.providerFeeGst());
        assertEquals(new BigDecimal("23.01"), fee.totalCharge());
    }
}
