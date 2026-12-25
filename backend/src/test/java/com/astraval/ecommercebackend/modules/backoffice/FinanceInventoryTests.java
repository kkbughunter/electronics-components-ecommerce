package com.astraval.ecommercebackend.modules.backoffice;

import com.astraval.ecommercebackend.modules.backoffice.inventory.*;
import com.astraval.ecommercebackend.modules.product.*;
import com.astraval.ecommercebackend.common.util.EmailUtil;
import java.math.BigDecimal;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;
import static org.assertj.core.api.Assertions.*;
import static com.astraval.ecommercebackend.modules.backoffice.api.BackofficeDtos.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:finance;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
"spring.datasource.driver-class-name=org.h2.Driver","spring.datasource.username=sa","spring.datasource.password=",
"spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect","spring.jpa.hibernate.ddl-auto=create-drop","spring.sql.init.mode=never","spring.jpa.defer-datasource-initialization=false",
"r2.enabled=false","jwt.secret=test-secret-key-test-secret-key-123456"})
@Transactional
class FinanceInventoryTests {
    @Autowired InventoryService stock;
    @Autowired ProductRepository products;
    @Autowired StockLotRepository lots;
    @MockitoBean EmailUtil mail;
    @Autowired com.astraval.ecommercebackend.modules.backoffice.purchasing.PurchasingService purchasing;
    @Autowired com.astraval.ecommercebackend.modules.backoffice.sales.BackofficeSalesService sales;
    @Autowired com.astraval.ecommercebackend.modules.backoffice.customer.BusinessCustomerService customers;
    @Autowired com.astraval.ecommercebackend.modules.order.OrderService orderService;
    @Autowired com.astraval.ecommercebackend.modules.order.OrderRepository orders;
    @Autowired com.astraval.ecommercebackend.modules.user.UserRepository users;
    @Autowired jakarta.persistence.EntityManager entityManager;
    @Autowired StockMovementRepository movements;
    @Autowired com.astraval.ecommercebackend.modules.backoffice.finance.OverallReportService overall;

    @Test void fifoSpansBatchesAndReportUsesPersistedAllocations() {
        var p=product(0,null);
        stock.receive(p,5,new BigDecimal("325"),"first-example",1L,10L,2L);
        stock.receive(p,25,new BigDecimal("310"),"second-example",1L,11L,3L);
        for(var input:List.of(new String[]{"4","385"},new String[]{"2","365"})) {
            int quantity=Integer.parseInt(input[0]);
            var movement=stock.apply(p,-quantity,"MANUAL_SALE",UUID.randomUUID().toString(),1L);
            var order=new com.astraval.ecommercebackend.modules.order.Order();order.setOrderNumber(UUID.randomUUID().toString());
            order.setPaymentStatus(com.astraval.ecommercebackend.modules.order.PaymentStatus.PAID);order.setStockCommitted(true);
            var line=new com.astraval.ecommercebackend.modules.order.OrderItem();line.setOrder(order);line.setProduct(p);line.setProductName(p.getName());
            line.setQuantity(quantity);line.setUnitPrice(new BigDecimal(input[1]));line.setLineTotal(line.getUnitPrice().multiply(BigDecimal.valueOf(quantity)));line.recordInventoryCost(movement);
            order.getItems().add(line);order.setTotalAmount(line.getLineTotal());orders.saveAndFlush(order);
        }
        entityManager.clear();
        var report=overall.report();
        var batches=report.batches().stream().filter(b->b.productId().equals(p.getProductId())).toList();
        assertThat(batches).hasSize(2);
        assertThat(batches.getFirst().sales()).extracting(s->s.quantity()+"x"+s.unitPrice().intValue()).containsExactly("4x385","1x365");
        assertThat(batches.getFirst().profit()).isEqualByComparingTo("280");
        assertThat(batches.getLast().profit()).isEqualByComparingTo("55");
        assertThat(batches.getLast().stockQuantity()).isEqualTo(24);
        assertThat(batches.getLast().stockValue()).isEqualByComparingTo("7440");
        assertThat(report.orders().stream().map(com.astraval.ecommercebackend.modules.backoffice.finance.OverallReportService.OrderRow::profit)).contains(new BigDecimal("95.0000"),new BigDecimal("240.0000"));
    }

    Product product(int quantity, String cost) {
        var p=new Product(); p.setName("ESP32-C3 "+UUID.randomUUID()); p.setPrice(new BigDecimal("300"));
        p.setStockQuantity(quantity); p.setPurchaseCost(cost==null?null:new BigDecimal(cost));
        return products.saveAndFlush(p);
    }
    @Test void fifoUsesOlderCheaperLotsRetriesAndOriginalRestoration() {
        var p=product(0,null);
        stock.receive(p,25,new BigDecimal("200"),"cheap",1L,10L,2L);
        stock.receive(p,6,new BigDecimal("225"),"expensive",1L,11L,3L);
        var first=stock.apply(p,-2,"MANUAL_SALE","sale1",1L);
        assertThat(first.getTotalCost()).isEqualByComparingTo("400");
        assertThat(p.getStockQuantity()).isEqualTo(29);
        assertThat(value(p)).isEqualByComparingTo("5950");
        stock.apply(p,-2,"MANUAL_SALE","sale1",1L);
        assertThat(p.getStockQuantity()).isEqualTo(29);
        var second=stock.apply(p,-5,"ONLINE_SALE","sale2",1L);
        assertThat(second.getTotalCost()).isEqualByComparingTo("1000");
        stock.restore(p,2,"cancel1",1L,List.of(first.getOperationKey()),null);
        stock.restore(p,2,"cancel1",1L,List.of(first.getOperationKey()),null);
        assertThat(p.getStockQuantity()).isEqualTo(26);
        assertThat(stock.apply(p,-1,"MANUAL_SALE","sale3",1L).getTotalCost()).isEqualByComparingTo("200");
        assertThatThrownBy(()->stock.apply(p,-3,"MANUAL_SALE","sale1",1L)).hasMessageContaining("different");
    }
    @Test void receiptMustPreserveLegacyCostBeforeNewPriceChangesAndMissingCostsStayUnknown() {
        var p=product(2,"225");
        stock.receive(p,25,new BigDecimal("200"),"receipt",1L,10L,2L);
        p.setPurchaseCost(new BigDecimal("999")); // supplier quote, not inventory cost
        var sale=stock.apply(p,-3,"ONLINE_SALE","sale",1L);
        assertThat(sale.getTotalCost()).isEqualByComparingTo("650");
        assertThat(sale.isEstimatedCost()).isTrue();
        var unknown=product(3,null);
        assertThat(stock.apply(unknown,-1,"ONLINE_SALE","unknown",1L).getTotalCost()).isNull();
    }
    @Test void openingBatchReconciliationDoesNotIncreaseStockAndCannotRewriteConsumedCosts() {
        var p=product(31,"225");
        var rows=List.of(new InventoryService.OpeningBatch(6,new BigDecimal("225"),"Supplier A"),new InventoryService.OpeningBatch(25,new BigDecimal("200"),"Supplier B"));
        stock.openingBatches(p.getProductId(),31,rows,"Counted original invoices",1L);
        assertThat(p.getStockQuantity()).isEqualTo(31);
        assertThat(value(p)).isEqualByComparingTo("6350");
        assertThat(stock.apply(p,-2,"MANUAL_SALE","opening-sale",1L).getTotalCost()).isEqualByComparingTo("450");
        assertThatThrownBy(()->stock.openingBatches(p.getProductId(),29,List.of(new InventoryService.OpeningBatch(29,new BigDecimal("200"),"Wrong")),"Correction",1L)).hasMessageContaining("consumed");
        var other=product(10,"1");
        assertThatThrownBy(()->stock.openingBatches(other.getProductId(),10,rows,"Mismatch",1L)).hasMessageContaining("match");
    }
    BigDecimal value(Product p) { return lots.findByProductIdOrderByIdAsc(p.getProductId()).stream().map(l->l.getUnitCost().multiply(BigDecimal.valueOf(l.getRemainingQuantity()))).reduce(BigDecimal.ZERO,BigDecimal::add); }

    @Test @org.springframework.security.test.context.support.WithMockUser(username="1",roles="SUPER_ADMIN")
    void quoteBeforeFirstStockMovementDoesNotRevalueLegacyStock() {
        var p=product(6,"225");
        var vendor=purchasing.saveVendor(null,new VendorInput("Quote vendor",null,null,null,null,"33",null,true));
        purchasing.savePrice(vendor.getId(),new VendorPriceInput(p.getProductId(),p.getName(),"PCS",1,new BigDecimal("300"),true));
        assertThat(stock.apply(p,-1,"MANUAL_SALE","quote-sale",1L).getTotalCost()).isEqualByComparingTo("225");
    }
    @Test void existingMovementRowsWithNullAddedColumnsRemainReadable() {
        var p=product(0,"1");var movement=stock.apply(p,1,"OPENING_STOCK",UUID.randomUUID().toString(),1L);
        entityManager.flush();
        entityManager.createNativeQuery("update stock_movement set estimated_cost=null,restored=null where id=:id").setParameter("id",movement.getId()).executeUpdate();
        entityManager.clear();
        assertThat(movements.findById(movement.getId()).orElseThrow().isRestored()).isFalse();
    }

    @Test @org.springframework.security.test.context.support.WithMockUser(username="1",roles="SUPER_ADMIN")
    void realPurchasesManualAndOnlineSalesUseBatchesAndPhysicalReturnRestoresOnlyOnce() {
        var p=product(0,"225");p.setHsnCode("8542");
        for(var receipt:List.of(new String[]{"6","225"},new String[]{"25","200"})) {
            var vendor=purchasing.saveVendor(null,new VendorInput("Supplier "+receipt[1],null,null,null,null,"33",null,true));
            purchasing.savePrice(vendor.getId(),new VendorPriceInput(p.getProductId(),p.getName(),"PCS",1,new BigDecimal(receipt[1]),true));
            purchasing.place(null,new PlacePurchaseInput(new PoInput(vendor.getId(),null,null,List.of(new PoLine(p.getProductId(),Integer.parseInt(receipt[0]),"PCS",1,new BigDecimal(receipt[1])))),BigDecimal.ZERO,true,UUID.randomUUID().toString(),null));
            // Purchases no longer add stock; the costed batch that a receipt used to create is added directly.
            stock.produce(p,Integer.parseInt(receipt[0]),new BigDecimal(receipt[1]),"batch-"+UUID.randomUUID(),1L);
        }
        var customer=customers.save(null,new CustomerInput("Maker",null,"LOCAL",null,null,"9999999999","Chennai","33",null,true));
        var input=new SaleInput(UUID.randomUUID().toString(),customer.id(),List.of(new SaleLine(p.getProductId(),2,new BigDecimal("240"))),BigDecimal.ZERO,"Agreed price","33",null);
        var sale=sales.create(input);assertThat(sales.create(input).getOrderId()).isEqualTo(sale.getOrderId());
        assertThat(sale.getItems().getFirst().getInventoryCostTotal()).isEqualByComparingTo("450");
        var snapshot=com.astraval.ecommercebackend.modules.checkout.CheckoutSnapshot.from(sale);
        var u=new com.astraval.ecommercebackend.modules.user.User();u.setEmail(UUID.randomUUID()+"@example.test");u.setPassword("test");u=users.saveAndFlush(u);
        var online=orderService.finalizePaidCheckout(u.getUserId(),snapshot,UUID.randomUUID().toString());
        assertThat(orders.findById(online.orderId()).orElseThrow().getItems().getFirst().getInventoryCostTotal()).isEqualByComparingTo("450");
        sale.setStatus(com.astraval.ecommercebackend.modules.order.OrderStatus.DELIVERED);
        var returned=new com.astraval.ecommercebackend.modules.order.dto.UpdateOrderStatusRequest(com.astraval.ecommercebackend.modules.order.OrderStatus.RETURNED,null,null,null,"Two units inspected and returned to stock",null,null);
        orderService.updateOrderStatusForAdmin(sale.getOrderId(),returned);
        orderService.updateOrderStatusForAdmin(sale.getOrderId(),returned);
        assertThat(p.getStockQuantity()).isEqualTo(29);
        assertThat(value(p)).isEqualByComparingTo("5900");
    }
}
