package com.astraval.ecommercebackend.modules.backoffice;
import com.astraval.ecommercebackend.modules.backoffice.company.DeliveryPricingService;
import com.astraval.ecommercebackend.modules.backoffice.company.DeliveryPricingService.Settings;
import com.astraval.ecommercebackend.modules.backoffice.company.DeliveryPricingService.StateCharge;
import com.astraval.ecommercebackend.modules.backoffice.company.DeliverySetting;
import com.astraval.ecommercebackend.modules.backoffice.company.DeliverySettingRepository;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import java.math.BigDecimal;
import java.util.*;
import org.junit.jupiter.api.Test;
import com.astraval.ecommercebackend.common.exception.BadRequestException;

class DeliveryPricingServiceTests {
    private final DeliverySettingRepository repository = mock(DeliverySettingRepository.class);
    private final DeliveryPricingService service = new DeliveryPricingService(repository);

    @Test void tamilNaduPaysSixtyFiveAndEveryOtherStateEightyFiveByDefault() {
        when(repository.findById(DeliverySetting.ID)).thenReturn(Optional.empty());
        for (String state : List.of("Tamil Nadu", "tamilnadu", " TN ", "33"))
            assertThat(service.charge(state, 1)).as(state).isEqualByComparingTo("65.00");
        for (String state : Arrays.asList("Karnataka", "Kerala", "California", "", null))
            assertThat(service.charge(state, 1)).as(String.valueOf(state)).isEqualByComparingTo("85.00");
    }

    @Test void weightAndItemCountDoNotChangeTheCharge() {
        when(repository.findById(DeliverySetting.ID)).thenReturn(Optional.of(setting("90.00", "3.00", Map.of("29", "70.00"))));
        assertThat(service.calculate("Karnataka", new BigDecimal("0.05"), 1)).isEqualByComparingTo("70.00");
        assertThat(service.calculate("Karnataka", new BigDecimal("3.00"), 25)).isEqualByComparingTo("70.00");
        assertThat(service.calculate("Kerala", null, 4)).isEqualByComparingTo("90.00");
    }

    @Test void checkoutRejectsCartsAboveTheConfiguredWeight() {
        when(repository.findById(DeliverySetting.ID)).thenReturn(Optional.of(setting("85.00", "2.50", Map.of())));
        assertThatThrownBy(() -> service.calculate("33", new BigDecimal("2.501"), 1))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("above 2.5 kg");
        assertThatThrownBy(() -> service.calculate("33", new BigDecimal("-1"), 1)).isInstanceOf(BadRequestException.class);
        // The cart view only shows the charge; the weight limit is enforced when checkout starts.
        assertThat(service.charge("33", 1)).isEqualByComparingTo("85.00");
    }

    @Test void emptyOrderHasNoDeliveryCharge() {
        assertThat(service.calculate("33", BigDecimal.TEN, 0)).isEqualByComparingTo("0.00");
        assertThat(service.charge("33", 0)).isEqualByComparingTo("0.00");
        verifyNoInteractions(repository);
    }

    @Test void updateReplacesStateChargesAndListsThemByStateName() {
        var existing = setting("85.00", "3.00", Map.of("33", "65.00"));
        when(repository.findById(DeliverySetting.ID)).thenReturn(Optional.of(existing));
        when(repository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        var saved = service.update(new Settings(new BigDecimal("90"), new BigDecimal("5"), List.of(
                new StateCharge("Tamil Nadu", null, new BigDecimal("60")),
                new StateCharge("29", "ignored", new BigDecimal("70.5")))));

        assertThat(saved.defaultCharge()).isEqualByComparingTo("90.00");
        assertThat(saved.maxOrderWeightKg()).isEqualByComparingTo("5.00");
        assertThat(saved.stateCharges()).containsExactly(
                new StateCharge("29", "Karnataka", new BigDecimal("70.50")),
                new StateCharge("33", "Tamil Nadu", new BigDecimal("60.00")));
        assertThat(existing.getStateCharges()).containsOnlyKeys("29", "33");
    }

    @Test void updateRejectsInvalidSettings() {
        when(repository.findById(DeliverySetting.ID)).thenReturn(Optional.empty());
        BigDecimal ok = new BigDecimal("85"), kg = new BigDecimal("3");
        assertThatThrownBy(() -> service.update(new Settings(null, kg, List.of()))).hasMessageContaining("standard delivery charge");
        assertThatThrownBy(() -> service.update(new Settings(new BigDecimal("-1"), kg, List.of()))).hasMessageContaining("standard delivery charge");
        assertThatThrownBy(() -> service.update(new Settings(ok, new BigDecimal("0.001"), List.of()))).hasMessageContaining("maximum order weight");
        assertThatThrownBy(() -> service.update(new Settings(ok, kg, List.of(new StateCharge("Atlantis", null, ok)))))
                .hasMessageContaining("valid state");
        assertThatThrownBy(() -> service.update(new Settings(ok, kg, List.of(new StateCharge("33", null, null)))))
                .hasMessageContaining("Tamil Nadu");
        assertThatThrownBy(() -> service.update(new Settings(ok, kg, List.of(
                new StateCharge("33", null, ok), new StateCharge("Tamil Nadu", null, ok)))))
                .hasMessageContaining("Tamil Nadu is listed more than once");
        verify(repository, never()).save(any());
    }

    private static DeliverySetting setting(String standard, String maxKg, Map<String, String> states) {
        var setting = new DeliverySetting();
        setting.setDefaultCharge(new BigDecimal(standard));
        setting.setMaxOrderWeightKg(new BigDecimal(maxKg));
        states.forEach((code, amount) -> setting.getStateCharges().put(code, new BigDecimal(amount)));
        return setting;
    }
}
