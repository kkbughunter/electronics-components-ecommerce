package com.astraval.ecommercebackend.modules.backoffice;

import com.astraval.ecommercebackend.modules.backoffice.finance.OverallReportService;
import com.astraval.ecommercebackend.modules.backoffice.inventory.*;
import com.astraval.ecommercebackend.modules.backoffice.vendor.*;
import com.astraval.ecommercebackend.modules.order.*;
import com.astraval.ecommercebackend.modules.product.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.mockito.Mockito.*;
import static org.assertj.core.api.Assertions.*;

class OverallReportTests {
    final StockLotRepository lots = mock(StockLotRepository.class);
    final StockMovementRepository movements = mock(StockMovementRepository.class);
    final ProductRepository products = mock(ProductRepository.class);
    final VendorRepository vendors = mock(VendorRepository.class);
    final OrderRepository orders = mock(OrderRepository.class);
    final OverallReportService service = new OverallReportService(lots, movements, products, vendors, orders);
    final Product product = new Product();
    final List<StockMovement> savedMovements = new ArrayList<>();
    final List<Order> savedOrders = new ArrayList<>();

    OverallReportTests() {
        product.setProductId(1L); product.setName("ESP32");
        when(products.findAll()).thenReturn(List.of(product));
        when(vendors.findAll()).thenReturn(List.of());
        when(movements.findAllForOverallReport()).thenReturn(savedMovements);
        when(orders.findAllForOverallReport()).thenReturn(savedOrders);
    }
    StockLot lot(long id, int original, int remaining, String cost) {
        var lot = new StockLot(); lot.setId(id); lot.setProductId(1L); lot.setSource("PURCHASE_RECEIPT");
        lot.setOriginalQuantity(original); lot.setRemainingQuantity(remaining); lot.setUnitCost(new BigDecimal(cost));
        lot.setCreatedAt(LocalDateTime.of(2026,10,13,12,0).plusDays(id)); return lot;
    }
    Order sale(long id, int quantity, String price, StockLot[] batches, int... quantities) {
        var order = new Order(); order.setOrderId(id); order.setOrderNumber("ORD-"+id);
        order.setCreatedDt(LocalDateTime.of(2026,11,1,12,0).plusDays(id)); order.setPaymentStatus(PaymentStatus.PAID); order.setStockCommitted(true);
        var line = new OrderItem(); line.setOrderItemId(id); line.setProduct(product); line.setProductName("ESP32");
        line.setQuantity(quantity); line.setUnitPrice(new BigDecimal(price)); line.setLineTotal(line.getUnitPrice().multiply(BigDecimal.valueOf(quantity)));
        order.setTotalAmount(line.getLineTotal()); order.setSubtotalAmount(line.getLineTotal()); order.getItems().add(line);
        var movement = new StockMovement(); movement.setOperationKey("sale:"+id); movement.setProductId(1L); movement.setPieces(-quantity);
        for(int i=0;i<batches.length;i++) {
            var allocation = new StockAllocation(); allocation.setLot(batches[i]); allocation.setQuantity(quantities[i]); allocation.setUnitCost(batches[i].getUnitCost());
            movement.getAllocations().add(allocation);
        }
        line.setStockMovementKey(movement.getOperationKey()); savedMovements.add(movement); savedOrders.add(order); return order;
    }
    @Test void exactExamplePreservesSellingPricesAndReconcilesOrdersWithBatches() {
        product.setStockQuantity(24);
        var first=lot(1,5,0,"325"); var second=lot(2,25,24,"310"); when(lots.findAll()).thenReturn(List.of(second,first));
        sale(2,4,"385",new StockLot[]{first},4); sale(4,2,"365",new StockLot[]{first,second},1,1);
        var report=service.report();
        var a=report.batches().getFirst(); var b=report.batches().getLast();
        assertThat(a.sales()).extracting(OverallReportService.SaleSplit::quantity).containsExactly(4,1);
        assertThat(a.sales()).extracting(s->s.unitPrice().intValue()).containsExactly(385,365);
        assertThat(a.revenue()).isEqualByComparingTo("1905"); assertThat(a.cost()).isEqualByComparingTo("1625");
        assertThat(a.profit()).isEqualByComparingTo("280"); assertThat(b.profit()).isEqualByComparingTo("55");
        assertThat(b.stockQuantity()).isEqualTo(24); assertThat(b.stockValue()).isEqualByComparingTo("7440");
        assertThat(report.orders()).extracting(o->o.profit().intValue()).containsExactly(95,240);
    }
    @Test void discountsAndTaxAreNotCountedAsProfitAndSplitCentsReconcile() {
        var a=lot(1,1,0,"10"); var b=lot(2,2,0,"12"); when(lots.findAll()).thenReturn(List.of(a,b));
        var order=sale(1,3,"20",new StockLot[]{a,b},1,2);
        order.setTotalAmount(new BigDecimal("64.01")); order.setTaxAmount(new BigDecimal("9")); order.setShippingFee(new BigDecimal("5"));
        var report=service.report();
        assertThat(report.orders().getFirst().revenue()).isEqualByComparingTo("50.01");
        assertThat(report.orders().getFirst().profit()).isEqualByComparingTo("16.01");
        assertThat(report.batches().stream().map(OverallReportService.BatchRow::revenue).reduce(BigDecimal.ZERO,BigDecimal::add)).isEqualByComparingTo("50.01");
        assertThat(report.batches().getFirst().sales().getFirst().unitPrice()).isEqualByComparingTo("20");
    }
    @Test void unpaidAndReturnedSalesDoNotInventRevenueOrChangeStock() {
        var batch=lot(1,10,8,"10"); when(lots.findAll()).thenReturn(List.of(batch));
        sale(1,2,"20",new StockLot[]{batch},2).setPaymentStatus(PaymentStatus.PENDING);
        var returned=sale(2,1,"20",new StockLot[]{batch},1); returned.setStatus(OrderStatus.RETURNED); returned.setStockCommitted(false);
        savedMovements.getLast().setRestored(true);
        var report=service.report(); var row=report.batches().getFirst();
        assertThat(row.soldQuantity()).isZero(); assertThat(row.revenue()).isZero(); assertThat(row.cost()).isZero();
        assertThat(row.stockQuantity()).isEqualTo(8); assertThat(report.orders()).hasSize(2);
    }
    @Test void refundWithoutStockReturnRetainsCostLoss() {
        var batch=lot(1,10,8,"10"); when(lots.findAll()).thenReturn(List.of(batch));
        var order=sale(1,2,"20",new StockLot[]{batch},2); order.setPaymentStatus(PaymentStatus.REFUNDED);
        assertThat(service.report().batches().getFirst().profit()).isEqualByComparingTo("-20");
        assertThat(service.report().orders().getFirst().profit()).isEqualByComparingTo("-20");
    }
    @Test void missingAllocationsAreVisibleAndOpeningStockIsNotAPurchase() {
        var batch=lot(1,10,8,"10"); batch.setSource("LEGACY_OPENING"); when(lots.findAll()).thenReturn(List.of(batch));
        sale(1,2,"20",new StockLot[]{batch},2); savedMovements.clear();
        var report=service.report();
        assertThat(report.batches().stream().mapToInt(OverallReportService.BatchRow::receivedQuantity).sum()).isZero();
        assertThat(report.orders().getFirst().profit()).isNull();
        assertThat(report.batches()).anySatisfy(row->{assertThat(row.source()).isEqualTo("UNALLOCATED"); assertThat(row.profit()).isNull(); assertThat(row.revenue()).isEqualByComparingTo("40");});
    }
    @Test void mismatchedCatalogAndBatchStockSuppressesValuationAndWarnsWithoutInventingPurchases() {
        product.setStockQuantity(10);
        when(lots.findAll()).thenReturn(List.of(lot(1,8,8,"10")));
        var report=service.report();
        assertThat(report.batches().getFirst().stockValue()).isNull();
        assertThat(report.batches().getFirst().receivedQuantity()).isEqualTo(8);
        assertThat(report.warnings()).singleElement().asString().contains("batch stock is 8 but catalog stock is 10");
    }
}
