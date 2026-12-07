package com.astraval.ecommercebackend.modules.backoffice;
import com.astraval.ecommercebackend.modules.backoffice.company.DeliveryPricingService;
import com.astraval.ecommercebackend.modules.backoffice.company.DeliveryRate;
import com.astraval.ecommercebackend.modules.backoffice.company.DeliveryRateRepository;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import com.astraval.ecommercebackend.common.exception.BadRequestException;

class DeliveryPricingServiceTests {
    private final DeliveryRateRepository rates = mock(DeliveryRateRepository.class);
    private final DeliveryPricingService service = new DeliveryPricingService(rates);

    @Test void roundsWeightUpToNextHalfKilogramSlab() {
        var rate = new DeliveryRate("33", new BigDecimal("1.50"), new BigDecimal("115.00"));
        when(rates.findByStateCodeAndMaxWeightKg("33", new BigDecimal("1.50"))).thenReturn(Optional.of(rate));
        assertEquals(new BigDecimal("115.00"), service.calculate("Tamil Nadu", new BigDecimal("1.01"), 1));
    }

    @Test void rejectsOrdersOverThreeKilograms() {
        assertThrows(BadRequestException.class, () -> service.calculate("33", new BigDecimal("3.001"), 1));
    }

    @Test void unrecognisedStatesUseWeightBasedDeliveryFees() {
        assertEquals(new BigDecimal("50.00"), service.calculate("California", new BigDecimal("1"), 1));
        assertEquals(new BigDecimal("80.00"), service.calculate("TN", new BigDecimal("1.01"), 1));
        assertEquals(new BigDecimal("50.00"), service.calculate(null, new BigDecimal("1"), 1));
        assertThrows(BadRequestException.class, () -> service.calculate("California", new BigDecimal("3.001"), 1));
    }

    @Test void emptyOrderHasNoDeliveryCharge() {
        assertEquals(new BigDecimal("0.00"), service.calculate("33", BigDecimal.TEN, 0));
    }
}
