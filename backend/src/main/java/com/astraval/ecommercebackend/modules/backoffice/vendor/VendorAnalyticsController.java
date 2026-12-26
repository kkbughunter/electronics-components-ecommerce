package com.astraval.ecommercebackend.modules.backoffice.vendor;
import com.astraval.ecommercebackend.modules.backoffice.purchasing.PurchaseOrder;
import com.astraval.ecommercebackend.modules.backoffice.purchasing.PurchaseOrderRepository;

import java.math.*;
import java.time.*;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import com.astraval.ecommercebackend.common.exception.ResourceNotFoundException;
import com.astraval.ecommercebackend.common.util.ApiResponseFactory;
import com.astraval.ecommercebackend.modules.order.*;
import com.astraval.ecommercebackend.modules.product.*;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('SUPER_ADMIN')")
@Transactional(readOnly = true)
public class VendorAnalyticsController {
    private final VendorRepository vendors;
    private final VendorProductPriceRepository mappings;
    private final ProductRepository products;
    private final PurchaseOrderRepository purchases;
    private final OrderRepository sales;
    public VendorAnalyticsController(VendorRepository vendors, VendorProductPriceRepository mappings,
            ProductRepository products, PurchaseOrderRepository purchases, OrderRepository sales) {
        this.vendors=vendors; this.mappings=mappings; this.products=products; this.purchases=purchases; this.sales=sales;
    }
    public record Item(Long id, Long vendorId, String vendorName, Long productId, String productName,
            String unit, int piecesPerUnit, BigDecimal unitPrice, BigDecimal vendorPrice,
            BigDecimal sellingPrice, BigDecimal difference, boolean active, long unitsSold, String vendorProductName) {}
    public record Month(String month, long unitsSold, BigDecimal sellingPrice, BigDecimal vendorPrice) {}
    public record Detail(String productName, List<Item> items, List<Month> months) {}
    public record VendorDetail(Vendor vendor, List<Item> items, List<PurchaseOrder> purchaseOrders) {}

    private List<OrderItem> soldLines() {
        return sales.findForVendorAnalytics(YearMonth.now().minusMonths(11).atDay(1).atStartOfDay(), LocalDateTime.now()).stream()
            .filter(o -> o.getPaymentStatus()==PaymentStatus.PAID && !Set.of(OrderStatus.CANCELLED,
                OrderStatus.REFUNDED, OrderStatus.RETURNED, OrderStatus.REFUND_IN_PROCESS).contains(o.getStatus()))
            .flatMap(o -> o.getItems().stream()).toList();
    }
    private List<Item> items(List<OrderItem> lines) {
        var vendorMap=vendors.findAll().stream().collect(Collectors.toMap(Vendor::getId, v->v));
        var maps=mappings.findAll();
        var productMap=products.findAllById(maps.stream().map(VendorProductPrice::getProductId).distinct().toList())
            .stream().collect(Collectors.toMap(Product::getProductId, p->p));
        var quantities=lines.stream().collect(Collectors.groupingBy(i->i.getProduct().getProductId(), Collectors.summingLong(OrderItem::getQuantity)));
        return maps.stream().map(m->{
            var p=productMap.get(m.getProductId()); var v=vendorMap.get(m.getVendorId());
            var cost=m.getUnitPrice().divide(BigDecimal.valueOf(Math.max(1,m.getPiecesPerUnit())),4,RoundingMode.HALF_UP);
            var price=p==null?null:p.getPrice();
            return new Item(m.getId(),m.getVendorId(),v==null?"Unavailable vendor":v.getName(),m.getProductId(),
                p==null?m.getVendorProductName():p.getName(),m.getUnit(),m.getPiecesPerUnit(),m.getUnitPrice(),cost,
                price,price==null?null:price.subtract(cost),m.isActive(),quantities.getOrDefault(m.getProductId(),0L),m.getVendorProductName());
        }).sorted(Comparator.comparing(Item::vendorName).thenComparing(Item::productId)).toList();
    }
    @GetMapping("/vendor-items") public Object list() {
        return ApiResponseFactory.ok(items(soldLines()),"Success");
    }
    @GetMapping("/vendors/{id}/details") public Object vendor(@PathVariable Long id) {
        var vendor=vendors.findById(id).orElseThrow(()->new ResourceNotFoundException("Vendor not found"));
        var history=purchases.findByVendorIdOrderByIdDesc(id); history.forEach(p->p.getItems().size());
        return ApiResponseFactory.ok(new VendorDetail(vendor,items(soldLines()).stream().filter(i->i.vendorId().equals(id)).toList(),history),"Success");
    }
    @GetMapping("/vendor-items/{id}") public Object product(@PathVariable Long id, @RequestParam(required=false) Long vendorId) {
        var product=products.findById(id).orElseThrow(()->new ResourceNotFoundException("Product not found"));
        var lines=soldLines(); var productItems=items(lines).stream().filter(i->i.productId().equals(id)).toList();
        var history=purchases.findForProduct(id); List<Month> months=new ArrayList<>();
        for(int offset=11;offset>=0;offset--) {
            var month=YearMonth.now().minusMonths(offset);
            var sold=lines.stream().filter(i->i.getProduct().getProductId().equals(id) && YearMonth.from(i.getOrder().getCreatedDt()).equals(month)).toList();
            long qty=sold.stream().mapToLong(OrderItem::getQuantity).sum();
            var revenue=sold.stream().map(i->i.getUnitPrice().multiply(BigDecimal.valueOf(i.getQuantity()))).reduce(BigDecimal.ZERO,BigDecimal::add);
            BigDecimal costTotal=BigDecimal.ZERO; long purchased=0;
            for(var po:history) {
                if("DRAFT".equals(po.getStatus()) || !YearMonth.from(po.getCreatedAt()).equals(month) || (vendorId!=null && !vendorId.equals(po.getVendorId())))continue;
                for(var line:po.getItems()) if(line.getProductId().equals(id)) {
                    costTotal=costTotal.add(line.getUnitPrice().multiply(BigDecimal.valueOf(line.getQuantity()))); purchased+=line.getOrderedPieces();
                }
            }
            months.add(new Month(month.toString(),qty,qty==0?null:revenue.divide(BigDecimal.valueOf(qty),2,RoundingMode.HALF_UP),
                purchased==0?null:costTotal.divide(BigDecimal.valueOf(purchased),2,RoundingMode.HALF_UP)));
        }
        return ApiResponseFactory.ok(new Detail(product.getName(),productItems,months),"Success");
    }
}
