package com.astraval.ecommercebackend.modules.backoffice;

import com.astraval.ecommercebackend.modules.backoffice.finance.*;
import com.astraval.ecommercebackend.modules.order.*;
import com.astraval.ecommercebackend.modules.payment.*;
import com.astraval.ecommercebackend.modules.product.*;
import com.astraval.ecommercebackend.common.util.EmailUtil;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:finance;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
"spring.datasource.driver-class-name=org.h2.Driver","spring.datasource.username=sa","spring.datasource.password=",
"spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect","spring.jpa.hibernate.ddl-auto=create-drop","spring.sql.init.mode=never","spring.jpa.defer-datasource-initialization=false",
"r2.enabled=false","jwt.secret=test-secret-key-test-secret-key-123456"})
@Transactional @WithMockUser(username="1",roles="SUPER_ADMIN")
class FinanceApiTests {
    @Autowired FinanceService finance;
    @Autowired OrderRepository orders;
    @Autowired ProductRepository products;
    @Autowired PaymentTransactionRepository payments;
    @Autowired WebApplicationContext context;
    @MockitoBean EmailUtil mail;
    LocalDate day=LocalDate.of(2026,1,15);

    Order order(String cost,PaymentStatus payment,OrderStatus status,boolean committed) {
        var p=new Product();p.setName("Finance product");p.setPrice(new BigDecimal("235"));p=products.saveAndFlush(p);
        var o=new Order();o.setOrderNumber("FIN-"+UUID.randomUUID());o.setCreatedDt(day.atTime(12,0));
        o.setPaymentStatus(payment);o.setStatus(status);o.setStockCommitted(committed);
        o.setTotalAmount(new BigDecimal("529"));o.setSubtotalAmount(new BigDecimal("479"));o.setShippingFee(new BigDecimal("50"));o.setTaxAmount(BigDecimal.ZERO);
        var item=new OrderItem();item.setProduct(p);item.setOrder(o);item.setProductName("ESP32-C3");item.setQuantity(2);item.setUnitPrice(new BigDecimal("239.50"));item.setLineTotal(new BigDecimal("479"));
        item.setInventoryCostTotal(cost==null?null:new BigDecimal(cost));item.setInventoryCostEstimated(false);item.setStockMovementKey("test:"+UUID.randomUUID());o.getItems().add(item);
        return orders.saveAndFlush(o);
    }
    FinanceService.EntryInput entry(String category,String amount,String key) {return new FinanceService.EntryInput(key,day,category,new BigDecimal(amount),"Receipt 1","Test entry",null);}
    @Test void profitDeductsActualCostsOnceAndKeepsPurchasesAndCapitalOutOfProfit() {
        var o=order("450",PaymentStatus.PAID,OrderStatus.PLACED,true);
        var payment=new PaymentTransaction();payment.setOrder(o);payment.setGatewayOrderId(UUID.randomUUID().toString());payment.setReceipt("receipt");payment.setUserId(1L);payment.setStatus(PaymentTransactionStatus.CAPTURED);
        payment.setAmount(new BigDecimal("529"));payment.setGatewayFee(new BigDecimal("12.48"));payment.setGatewayFeeGst(new BigDecimal("1.90"));payments.saveAndFlush(payment);
        var key=UUID.randomUUID().toString();var input=entry("SHIPPING","65",key);
        var saved=finance.create(input);assertThat(finance.create(input).getId()).isEqualTo(saved.getId());
        finance.create(entry("OTHER_INCOME","10",UUID.randomUUID().toString()));
        finance.create(entry("PURCHASE_PAYMENT","6350",UUID.randomUUID().toString()));
        finance.create(entry("CAPITAL_IN","10000",UUID.randomUUID().toString()));
        var report=finance.report(day,day);
        assertThat(report.salesRevenue()).isEqualByComparingTo("529");
        assertThat(report.inventoryCost()).isEqualByComparingTo("450");
        assertThat(report.gatewayCharges()).isEqualByComparingTo("12.48"); // Razorpay fee already includes tax
        assertThat(report.netProfit()).isEqualByComparingTo("11.52");
        assertThat(report.journalCashOut()).isEqualByComparingTo("6415");
        assertThat(report.journalCashIn()).isEqualByComparingTo("10010");
        assertThatThrownBy(()->finance.create(entry("SHIPPING","66",key))).hasMessageContaining("different");
        finance.voidEntry(saved.getId(),"Duplicate receipt");finance.voidEntry(saved.getId(),"Duplicate receipt");
        assertThat(finance.report(day,day).netProfit()).isEqualByComparingTo("76.52");
    }
    @Test void unpaidCancelledAndUnreturnedRefundsHaveDifferentCostTreatment() {
        order("450",PaymentStatus.PENDING,OrderStatus.PLACED,true);
        order("450",PaymentStatus.PAID,OrderStatus.CANCELLED,false);
        order("450",PaymentStatus.REFUNDED,OrderStatus.REFUNDED,true);
        var report=finance.report(day,day);
        assertThat(report.salesRevenue()).isZero();assertThat(report.unpaidOrders()).isEqualTo(1);
        assertThat(report.inventoryCost()).isEqualByComparingTo("450");assertThat(report.netProfit()).isEqualByComparingTo("-450");
        assertThat(finance.report(day.plusDays(1),day.plusDays(1)).inventoryCost()).isZero();
    }
    @Test void missingCostsSuppressDefinitiveProfitAndTaxIsNotRevenue() {
        var order=order(null,PaymentStatus.PAID,OrderStatus.PLACED,true);order.setTaxAmount(new BigDecimal("79"));
        var report=finance.report(day,day);
        assertThat(report.salesRevenue()).isEqualByComparingTo("450");
        assertThat(report.netProfit()).isNull();assertThat(report.missingCostLines()).isEqualTo(1);
    }
    @Test void customerFeeRecoveryIsIncomeAndDateRangeExcludesNextMidnight() {
        var o=order("450",PaymentStatus.PAID,OrderStatus.PLACED,true);
        var p=new PaymentTransaction();p.setOrder(o);p.setGatewayOrderId(UUID.randomUUID().toString());p.setReceipt("receipt");p.setUserId(1L);p.setStatus(PaymentTransactionStatus.CAPTURED);
        p.setAmount(new BigDecimal("541.48"));p.setGatewayFee(new BigDecimal("12.48"));p.setGatewayFeeGst(new BigDecimal("1.90"));payments.saveAndFlush(p);
        var next=order("450",PaymentStatus.PAID,OrderStatus.PLACED,true);next.setCreatedDt(day.plusDays(1).atStartOfDay());orders.flush();
        var report=finance.report(day,day);
        assertThat(report.paidOrders()).isEqualTo(1);
        assertThat(report.salesRevenue()).isEqualByComparingTo("541.48");
        assertThat(report.netProfit()).isEqualByComparingTo("79");
    }
    @Test void legacyRefundWithoutReturnEvidenceDoesNotSilentlyRemoveCost() {
        var o=order("450",PaymentStatus.REFUNDED,OrderStatus.SHIPPED,true);o.setStockCommitted(null);
        var report=finance.report(day,day);
        assertThat(report.netProfit()).isNull();
        assertThat(report.missingCostLines()).isGreaterThan(0);
    }
    @Test void httpValidatesMoneyDatesAndRoleAndDoesNotExposePrivateOrderCosts() throws Exception {
        var mvc=MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        mvc.perform(get("/api/admin/finance/overall").with(user("2").roles("ADMIN"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/finance/overall").with(user("2").roles("USER"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/finance/overall")).andExpect(status().isOk()).andExpect(jsonPath("$.data.batches").isArray()).andExpect(jsonPath("$.data.orders").isArray());
        mvc.perform(get("/api/admin/finance").param("from",day.toString()).param("to",day.toString()).with(user("2").roles("ADMIN"))).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/finance/entries").with(user("2").roles("USER")).contentType("application/json").content("{}")).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/finance").param("from","2026-02-01").param("to","2026-01-01")).andExpect(status().isBadRequest());
        for(String amount:List.of("-1","1.001","0")) {
            mvc.perform(post("/api/admin/finance/entries").contentType("application/json").content("{\"requestKey\":\""+UUID.randomUUID()+"\",\"date\":\"2026-01-15\",\"category\":\"SHIPPING\",\"amount\":"+amount+",\"reference\":\"Bill\",\"description\":\"Courier\"}"))
                .andExpect(status().isBadRequest());
        }
        assertThatThrownBy(()->finance.create(entry("INVALID","1",UUID.randomUUID().toString()))).hasMessageContaining("category");
        var item=order("450",PaymentStatus.PAID,OrderStatus.PLACED,true).getItems().getFirst();
        // Public DTOs do not serialize the cost fields; entity fields are also explicitly ignored.
        assertThat(OrderItem.class.getDeclaredField("inventoryCostTotal").getAnnotation(com.fasterxml.jackson.annotation.JsonIgnore.class)).isNotNull();
    }
}
