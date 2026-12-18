package com.astraval.ecommercebackend.modules.backoffice.finance;

import com.astraval.ecommercebackend.modules.backoffice.inventory.*;
import com.astraval.ecommercebackend.modules.backoffice.vendor.*;
import com.astraval.ecommercebackend.modules.order.*;
import com.astraval.ecommercebackend.modules.product.*;
import java.math.*;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Read the actual allocations, never simulate or rewrite historical inventory. */
@Service
@Transactional(readOnly = true)
public class OverallReportService {
    private final StockLotRepository lots;
    private final StockMovementRepository movements;
    private final ProductRepository products;
    private final VendorRepository vendors;
    private final OrderRepository orders;

    public OverallReportService(StockLotRepository lots, StockMovementRepository movements,
            ProductRepository products, VendorRepository vendors, OrderRepository orders) {
        this.lots=lots; this.movements=movements; this.products=products; this.vendors=vendors; this.orders=orders;
    }

    public record SaleSplit(Long orderId, String orderNumber, Long productId, String productName,
        String batchKey, Long purchaseOrderId, String vendorName, LocalDateTime receivedAt,
        LocalDateTime date, String recognition, int quantity, BigDecimal unitPrice, BigDecimal unitCost,
        BigDecimal revenue, BigDecimal cost, BigDecimal profit, boolean estimated) {}
    public record BatchRow(String key, Long lotId, Long productId, String item, String category,
        Long purchaseOrderId, String vendorName, LocalDateTime receivedAt, String source, int originalQuantity,
        int receivedQuantity, BigDecimal purchasePrice, BigDecimal purchaseTotal, int soldQuantity,
        BigDecimal revenue, BigDecimal cost, BigDecimal profit, int stockQuantity, BigDecimal stockValue,
        boolean estimated, List<SaleSplit> sales) {}
    public record OrderRow(Long orderId, String orderNumber, LocalDateTime date, String buyer, String source,
        String status, String paymentStatus, String recognition, BigDecimal revenue, BigDecimal cost,
        BigDecimal profit, boolean estimated, List<SaleSplit> splits) {}
    public record Report(List<BatchRow> batches, List<OrderRow> orders, List<String> warnings) {}

    public Report report() {
        var productMap=products.findAll().stream().collect(Collectors.toMap(Product::getProductId,Function.identity()));
        var vendorMap=vendors.findAll().stream().collect(Collectors.toMap(Vendor::getId,Vendor::getName));
        var movementMap=movements.findAllForOverallReport().stream().collect(Collectors.toMap(StockMovement::getOperationKey,Function.identity()));
        var batches=new LinkedHashMap<String,Batch>();
        for(var lot:lots.findAll()) if(!lot.isSuperseded()) {
            var p=productMap.get(lot.getProductId());
            batches.put("lot-"+lot.getId(),new Batch(lot,p,"PRODUCTION".equals(lot.getSource())?"In-house (manufactured)":vendorMap.getOrDefault(lot.getVendorId(),"Not recorded")));
        }
        var result=new ArrayList<OrderRow>();
        var allOrders=new ArrayList<>(orders.findAllForOverallReport());
        allOrders.sort(Comparator.comparing(Order::getCreatedDt,Comparator.nullsFirst(Comparator.naturalOrder())).thenComparing(Order::getOrderId));
        for(var order:allOrders) {
            boolean reversed=order.getPaymentStatus()==PaymentStatus.REFUNDED || Set.of(OrderStatus.CANCELLED,OrderStatus.RETURNED,OrderStatus.REFUNDED,OrderStatus.REFUND_IN_PROCESS).contains(order.getStatus());
            boolean paid=order.getPaymentStatus()==PaymentStatus.PAID && !reversed;
            String recognition=paid?"PAID":reversed?"REVERSED":"UNPAID";
            BigDecimal revenue=paid?nz(order.getTotalAmount()).subtract(nz(order.getTaxAmount())).subtract(nz(order.getShippingFee())):BigDecimal.ZERO;
            var lines=order.getItems();
            var lineRevenues=distribute(revenue,lines.stream().map(l->nz(l.getLineTotal()).max(BigDecimal.ZERO)).toList());
            var splits=new ArrayList<SaleSplit>();
            for(int i=0;i<lines.size();i++) {
                var line=lines.get(i); var movement=movementMap.get(line.getStockMovementKey());
                boolean expense=paid || (reversed && !Boolean.FALSE.equals(order.getStockCommitted()));
                if(reversed && movement!=null && movement.isRestored()) expense=false;
                boolean valid=movement!=null && Objects.equals(movement.getProductId(),line.getProduct().getProductId())
                    && movement.getAllocations().stream().mapToInt(StockAllocation::getQuantity).sum()==line.getQuantity()
                    && movement.getAllocations().stream().allMatch(a->a.getQuantity()>0 && batches.containsKey("lot-"+a.getLot().getId()));
                if(valid) {
                    var allocations=movement.getAllocations();
                    var amounts=distribute(lineRevenues.get(i),allocations.stream().map(a->BigDecimal.valueOf(a.getQuantity())).toList());
                    for(int j=0;j<allocations.size();j++) {
                        var allocation=allocations.get(j); var batch=batches.get("lot-"+allocation.getLot().getId());
                        var cost=expense?multiply(allocation.getUnitCost(),allocation.getQuantity()):BigDecimal.ZERO;
                        var split=split(order,line,batch,recognition,allocation.getQuantity(),allocation.getUnitCost(),amounts.get(j),cost,allocation.isEstimatedCost());
                        batch.sales.add(split); splits.add(split);
                    }
                } else {
                    // Preserve revenue visibility without inventing a supplier or historical FIFO allocation.
                    var key="unallocated-"+line.getProduct().getProductId();
                    var batch=batches.computeIfAbsent(key,k->new Batch(k,line.getProduct(),"UNALLOCATED"));
                    var split=split(order,line,batch,recognition,line.getQuantity(),null,lineRevenues.get(i),expense?null:BigDecimal.ZERO,true);
                    batch.sales.add(split); splits.add(split);
                }
            }
            BigDecimal cost=lines.isEmpty() && paid?null:sumKnown(splits.stream().map(SaleSplit::cost).toList());
            result.add(new OrderRow(order.getOrderId(),order.getOrderNumber(),order.getCreatedDt(),order.getBuyerName(),order.getSource(),
                order.getStatus().name(),order.getPaymentStatus().name(),recognition,money(revenue),cost,difference(revenue,cost),
                splits.stream().anyMatch(SaleSplit::estimated),List.copyOf(splits)));
        }
        // Existing catalog stock without any batch cannot be assigned to a purchase receipt.
        var tracked=batches.values().stream().filter(b->b.lot!=null).map(b->b.productId).collect(Collectors.toSet());
        for(var p:productMap.values()) if(!tracked.contains(p.getProductId()) && p.getStockQuantity()!=null && p.getStockQuantity()>0) {
            var batch=new Batch("unrecorded-"+p.getProductId(),p,"UNRECORDED_STOCK");
            batch.unrecordedQuantity=p.getStockQuantity(); batches.put(batch.key,batch);
        }
        var warnings=new ArrayList<String>();
        var byProduct=batches.values().stream().filter(b->b.lot!=null).collect(Collectors.groupingBy(b->b.productId));
        for(var entry:byProduct.entrySet()) {
            var p=productMap.get(entry.getKey());
            long batchQuantity=entry.getValue().stream().mapToLong(b->b.lot.getRemainingQuantity()).sum();
            if(p!=null && batchQuantity!=(p.getStockQuantity()==null?0:p.getStockQuantity())) {
                entry.getValue().forEach(b->b.stockMismatch=true);
                warnings.add(p.getName()+": batch stock is "+batchQuantity+" but catalog stock is "+(p.getStockQuantity()==null?0:p.getStockQuantity())
                    +". Stock quantities shown are batch balances; valuation is unknown until reconciled.");
            }
        }
        var rows=batches.values().stream().map(Batch::row).sorted(Comparator.comparing(BatchRow::category)
            .thenComparing(BatchRow::item).thenComparing(BatchRow::productId)
            .thenComparing(BatchRow::receivedAt,Comparator.nullsLast(Comparator.naturalOrder())).thenComparing(BatchRow::key)).toList();
        Collections.reverse(result);
        return new Report(rows,result,warnings);
    }

    private SaleSplit split(Order order,OrderItem line,Batch batch,String recognition,int quantity,BigDecimal unitCost,
            BigDecimal revenue,BigDecimal cost,boolean estimated) {
        return new SaleSplit(order.getOrderId(),order.getOrderNumber(),line.getProduct().getProductId(),line.getProductName(),batch.key,
            batch.lot==null?null:batch.lot.getPurchaseOrderId(),batch.vendor,batch.lot==null?null:batch.lot.getCreatedAt(),
            order.getCreatedDt(),recognition,quantity,line.getUnitPrice(),unitCost,money(revenue),cost,difference(revenue,cost),estimated);
    }

    /** Residual cents go to the last non-zero share; totals always reconcile exactly. */
    private static List<BigDecimal> distribute(BigDecimal total,List<BigDecimal> weights) {
        var sum=weights.stream().reduce(BigDecimal.ZERO,BigDecimal::add);
        int last=weights.size()-1;
        while(last>0 && weights.get(last).signum()==0)last--;
        var result=new ArrayList<BigDecimal>(); var used=BigDecimal.ZERO;
        for(int i=0;i<weights.size();i++) {
            var share=i==last?total.subtract(used):sum.signum()==0?BigDecimal.ZERO:total.multiply(weights.get(i)).divide(sum,2,RoundingMode.DOWN);
            result.add(share); used=used.add(share);
        }
        return result;
    }
    private static BigDecimal nz(BigDecimal value){return value==null?BigDecimal.ZERO:value;}
    private static BigDecimal money(BigDecimal value){return value==null?null:value.setScale(2,RoundingMode.HALF_UP);}
    private static BigDecimal multiply(BigDecimal value,int quantity){return quantity==0?BigDecimal.ZERO:value==null?null:value.multiply(BigDecimal.valueOf(quantity));}
    private static BigDecimal difference(BigDecimal revenue,BigDecimal cost){return cost==null?null:revenue.subtract(cost);}
    private static BigDecimal sumKnown(List<BigDecimal> values){return values.stream().anyMatch(Objects::isNull)?null:values.stream().reduce(BigDecimal.ZERO,BigDecimal::add);}

    private static class Batch {
        final String key, item, category, vendor, source;
        final Long productId;
        final StockLot lot;
        int unrecordedQuantity;
        boolean stockMismatch;
        final List<SaleSplit> sales=new ArrayList<>();
        Batch(StockLot lot,Product p,String vendor) {
            this.key="lot-"+lot.getId(); this.lot=lot; this.vendor=vendor; this.source=lot.getSource();
            this.productId=lot.getProductId(); this.item=p==null?"Product #"+productId:p.getName(); this.category=category(p);
        }
        Batch(String key,Product p,String source) {
            this.key=key; this.lot=null; this.vendor="Not recorded"; this.source=source;
            this.productId=p.getProductId(); this.item=p.getName(); this.category=category(p);
        }
        static String category(Product p){return p==null || p.getCategory()==null?"Uncategorized":p.getCategory().getCategoryName();}
        BatchRow row() {
            int received=lot!=null && ("PURCHASE_RECEIPT".equals(source)||"PRODUCTION".equals(source))?lot.getOriginalQuantity():0;
            var revenue=sales.stream().map(SaleSplit::revenue).reduce(BigDecimal.ZERO,BigDecimal::add);
            var cost=sumKnown(sales.stream().map(SaleSplit::cost).toList());
            int remaining=lot==null?unrecordedQuantity:lot.getRemainingQuantity();
            return new BatchRow(key,lot==null?null:lot.getId(),productId,item,category,lot==null?null:lot.getPurchaseOrderId(),vendor,
                lot==null?null:lot.getCreatedAt(),source,lot==null?0:lot.getOriginalQuantity(),received,lot==null?null:lot.getUnitCost(),
                multiply(lot==null?null:lot.getUnitCost(),received),sales.stream().filter(s->"PAID".equals(s.recognition())).mapToInt(SaleSplit::quantity).sum(),
                revenue,cost,difference(revenue,cost),remaining,stockMismatch?null:multiply(lot==null?null:lot.getUnitCost(),remaining),
                lot==null || lot.isEstimatedCost() || sales.stream().anyMatch(SaleSplit::estimated),List.copyOf(sales));
        }
    }
}
