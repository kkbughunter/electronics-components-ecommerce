package com.astraval.ecommercebackend.modules.backoffice.sales;
import com.astraval.ecommercebackend.modules.backoffice.billing.InvoiceService;
import com.astraval.ecommercebackend.modules.backoffice.billing.TaxService;
import com.astraval.ecommercebackend.modules.backoffice.company.CompanyService;
import com.astraval.ecommercebackend.modules.backoffice.company.States;
import com.astraval.ecommercebackend.modules.backoffice.customer.BusinessCustomerService;
import com.astraval.ecommercebackend.modules.backoffice.inventory.InventoryService;
import com.astraval.ecommercebackend.modules.backoffice.pricing.PriceChangeNotice;
import com.astraval.ecommercebackend.modules.backoffice.pricing.PriceChangeNoticeRepository;
import com.astraval.ecommercebackend.modules.backoffice.purchasing.PurchasingService;
import static com.astraval.ecommercebackend.modules.backoffice.api.BackofficeDtos.*;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.context.ApplicationEventPublisher;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.astraval.ecommercebackend.common.exception.*;
import com.astraval.ecommercebackend.common.util.SecurityUtil;
import com.astraval.ecommercebackend.modules.order.*;
import com.astraval.ecommercebackend.modules.product.*;

@Service @Transactional
public class BackofficeSalesService {
    private final OrderRepository orders;private final ProductRepository products;private final BusinessCustomerService customers;
    private final CompanyService company;private final InventoryService stock;private final TaxService tax;private final InvoiceService invoices;
    private final SecurityUtil security;private final PurchasingService purchasing;private final ObjectMapper json;
    private final OrderService orderService;private final PriceChangeNoticeRepository notices;private final ApplicationEventPublisher events;
    public BackofficeSalesService(OrderRepository orders,ProductRepository products,BusinessCustomerService customers,CompanyService company,
        InventoryService stock,TaxService tax,InvoiceService invoices,SecurityUtil security,PurchasingService purchasing,ObjectMapper json,
        PriceChangeNoticeRepository notices,ApplicationEventPublisher events,OrderService orderService) {
        this.orders=orders;this.products=products;this.customers=customers;this.company=company;this.stock=stock;this.tax=tax;this.invoices=invoices;
        this.security=security;this.purchasing=purchasing;this.json=json;this.notices=notices;this.events=events;this.orderService=orderService;
    }
    public record CatalogItem(Long productId,String name,BigDecimal price,BigDecimal gstPercentage,int stockQuantity,
        BigDecimal minimumCost,String hsnCode,String baseUnit,Long version) {}
    public record ProfitPolicy(BigDecimal purchaseCost,BigDecimal sellingPrice,BigDecimal feePercentage,String costPolicy) {}
    public ProfitPolicy profitPolicy(Long id) {var product=products.findById(id).orElseThrow(()->new ResourceNotFoundException("Product not found"));var settings=company.get();return new ProfitPolicy(company.cost(product),product.getPrice(),settings.getPaymentFeePercentage(),settings.getCostPolicy());}
    public List<CatalogItem> catalog(String query) {
        String q=query==null?"":query.toLowerCase(Locale.ROOT).trim();
        return products.findByIsActiveTrue().stream().filter(p->p.getName().toLowerCase(Locale.ROOT).contains(q)).map(p->new CatalogItem(p.getProductId(),p.getName(),p.getPrice(),p.getGstPercentage(),
            p.getStockQuantity(),company.cost(p),p.getHsnCode(),p.getBaseUnit(),p.getVersion())).toList();
    }
    /** One product's billing details (GST, HSN, unit) and policy cost, for the admin product workspace. */
    public CatalogItem billing(Long id) {
        var p=products.findById(id).orElseThrow(()->new ResourceNotFoundException("Product not found"));
        return new CatalogItem(p.getProductId(),p.getName(),p.getPrice(),p.getGstPercentage(),p.getStockQuantity(),company.cost(p),p.getHsnCode(),p.getBaseUnit(),p.getVersion());
    }
    public CatalogItem metadata(Long id,ProductMetadata input) {
        if(input.hsnCode()!=null&&!input.hsnCode().isBlank()&&!input.hsnCode().matches("[0-9]{4,8}"))throw new BadRequestException("HSN must contain 4 to 8 digits");
        var product=stock.lock(List.of(id)).get(id);product.setHsnCode(input.hsnCode());product.setBaseUnit(input.baseUnit());
        return new CatalogItem(id,product.getName(),product.getPrice(),product.getGstPercentage(),product.getStockQuantity(),company.cost(product),product.getHsnCode(),product.getBaseUnit(),product.getVersion());
    }
    public TaxService.Quote preview(SaleInput input) {
        var settings=company.get();var buyer=customers.get(input.customerId());
        if(!buyer.active())throw new BadRequestException("Customer is inactive");
        List<TaxService.Input> rows=new ArrayList<>();
        for(var row:input.items()) {
            var p=products.findById(row.productId()).orElseThrow(()->new BadRequestException("Product not found"));
            if(!Boolean.TRUE.equals(p.getIsActive()))throw new BadRequestException("Product is inactive");
            rows.add(new TaxService.Input(p.getProductId(),p.getName(),p.getHsnCode(),p.getBaseUnit(),row.quantity(),p.getPrice(),row.unitPrice(),settings.isGstRegistered()?p.getGstPercentage():BigDecimal.ZERO,company.cost(p)));
        }
        return tax.calculate(rows,input.discount(),settings.getStateCode(),input.placeOfSupply()==null||input.placeOfSupply().isBlank()?buyer.stateCode():input.placeOfSupply());
    }
    public Order create(SaleInput input) {
        company.lock();String hash=purchasing.hash(input);Long actor=Long.valueOf(security.getCurrentSub());
        var existing=orders.findByManualRequestKey(input.requestKey());
        if(existing.isPresent()) {if(!hash.equals(existing.get().getManualRequestHash()))throw new BadRequestException("Request key already used with different order data");return existing.get();}
        var buyer=customers.get(input.customerId());
        if(buyer.address()==null||buyer.address().isBlank()||buyer.phone()==null||buyer.phone().isBlank())throw new BadRequestException("Complete the customer's address and phone before creating an order");
        var locked=stock.lock(input.items().stream().map(SaleLine::productId).toList());var quote=preview(input);
        boolean changed=input.items().stream().anyMatch(row->locked.get(row.productId()).getPrice().compareTo(row.unitPrice())!=0)||quote.discount().signum()>0;
        if(changed&&(input.priceChangeReason()==null||input.priceChangeReason().isBlank()))throw new BadRequestException("Explain the negotiated price or discount");
        var order=new Order();order.setOrderNumber("TMP-"+UUID.randomUUID());order.setSource("BACKOFFICE");order.setCustomerId(buyer.id());
        order.setManualRequestKey(input.requestKey());order.setManualRequestHash(hash);order.setBuyerName(buyer.businessName()!=null&&!buyer.businessName().isBlank()?buyer.businessName():buyer.firstName()+" "+(buyer.lastName()==null?"":buyer.lastName()));
        order.setBuyerEmail(buyer.email());order.setBuyerGstin(buyer.gstin());order.setBuyerAddress(buyer.address());order.setDeliveryAddressSnapshot(input.deliveryAddress()==null||input.deliveryAddress().isBlank()?buyer.address():input.deliveryAddress());
        order.setPlaceOfSupply(States.code(input.placeOfSupply()==null||input.placeOfSupply().isBlank()?buyer.stateCode():input.placeOfSupply()));order.setContactPhone(buyer.phone());
        order.setSubtotalAmount(quote.subtotal());order.setDiscountAmount(quote.discount());order.setTaxAmount(quote.tax());order.setShippingFee(BigDecimal.ZERO);order.setTotalAmount(quote.total());
        order.setPriceChangeReason(input.priceChangeReason());order.setCreatedBy(actor);order.setModifiedBy(actor);order.setStockCommitted(true);
        try{order.setTaxSnapshot(json.writeValueAsString(quote));}catch(Exception ex){throw new IllegalStateException(ex);}
        for(var line:quote.lines()) {
            var product=locked.get(line.productId());var stockChange=stock.apply(product,-line.quantity(),"MANUAL_SALE",input.requestKey(),actor);
            var item=new OrderItem();item.setOrder(order);item.setProduct(product);item.setProductName(line.name());item.setQuantity(line.quantity());item.recordInventoryCost(stockChange);item.setUnitPrice(line.unitPrice());item.setLineTotal(line.taxable());order.getItems().add(item);
        }
        var tracking=new OrderTrackingEvent();tracking.setOrder(order);tracking.setStatus(OrderStatus.PLACED);tracking.setNote("Backoffice order created");tracking.setCreatedBy(actor);order.getTrackingEvents().add(tracking);
        orders.saveAndFlush(order);order.setOrderNumber("ORD-"+String.format("%08d",order.getOrderId()));invoices.issue(order,quote);
        if(changed) {
            var notice=new PriceChangeNotice();notice.setOrderId(order.getOrderId());notice.setActorId(actor);notice.setReason(input.priceChangeReason());
            notice.setCatalogSubtotal(quote.lines().stream().map(l->l.catalogPrice().multiply(BigDecimal.valueOf(l.quantity()))).reduce(BigDecimal.ZERO,BigDecimal::add));notice.setAgreedSubtotal(quote.taxable());notices.save(notice);
            if(!security.hasRole("SUPER_ADMIN"))events.publishEvent(new PriceChangedEvent(order.getOrderNumber(),actor,notice.getCatalogSubtotal(),notice.getAgreedSubtotal(),input.priceChangeReason(),quote.lines()));
        }
        events.publishEvent(new OrderPlacedEvent(orderService.getOrderDetails(order.getOrderId())));
        return order;
    }
    public record PriceChangedEvent(String orderNumber,Long actor,BigDecimal before,BigDecimal after,String reason,List<TaxService.Line> lines) {}
}
