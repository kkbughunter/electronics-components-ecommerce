package com.astraval.ecommercebackend.modules.backoffice;
import com.astraval.ecommercebackend.modules.backoffice.billing.TaxService;
import static org.assertj.core.api.Assertions.*;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
class TaxServiceTests {
    private TaxService.Input item(long id, String price, int qty, String cost) {
        return new TaxService.Input(id, "ESP32", "8542", "PCS", qty, new BigDecimal(price), new BigDecimal(price),
            new BigDecimal("18"), cost == null ? null : new BigDecimal(cost));
    }
    @Test void domesticAndInterstateTaxAgreeWithInvoiceTotal() {
        var service = new TaxService();
        var local = service.calculate(List.of(item(1,"330",5,"200")), BigDecimal.ZERO,"33","33");
        assertThat(local.taxable()).isEqualByComparingTo("1650");
        assertThat(local.cgst()).isEqualByComparingTo("148.50");
        assertThat(local.sgst()).isEqualByComparingTo("148.50");
        assertThat(local.total()).isEqualByComparingTo("1947");
        var interstate = service.calculate(List.of(item(1,"330",5,"200")), BigDecimal.ZERO,"33","29");
        assertThat(interstate.igst()).isEqualByComparingTo("297");
        assertThat(interstate.cgst()).isZero();
    }
    @Test void allDiscountsMustLeavePriceStrictlyAbovePurchaseCost() {
        var service = new TaxService();
        assertThatThrownBy(() -> service.calculate(List.of(item(1,"200",2,"200")),BigDecimal.ZERO,"33","33"))
            .hasMessageContaining("above purchase cost");
        assertThatThrownBy(() -> service.calculate(List.of(item(1,"210",2,"200")),new BigDecimal("20"),"33","33"))
            .hasMessageContaining("above purchase cost");
        assertThatThrownBy(() -> service.calculate(List.of(item(1,"210",2,null)),BigDecimal.ZERO,"33","33"))
            .hasMessageContaining("Purchase cost");
    }
    @Test void roundingAllocatesEveryDiscountPaisa() {
        var quote = new TaxService().calculate(List.of(item(1,"10",1,"1"), item(2,"10",1,"1"),item(3,"10",1,"1")),new BigDecimal("1"),"33","33");
        assertThat(quote.lines().stream().map(TaxService.Line::discount).reduce(BigDecimal.ZERO,BigDecimal::add)).isEqualByComparingTo("1");
        assertThat(quote.lines().stream().map(TaxService.Line::total).reduce(BigDecimal.ZERO,BigDecimal::add)).isEqualByComparingTo(quote.total());
    }
}
