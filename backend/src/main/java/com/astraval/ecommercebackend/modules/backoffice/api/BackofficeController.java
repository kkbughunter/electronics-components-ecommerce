package com.astraval.ecommercebackend.modules.backoffice.api;
import com.astraval.ecommercebackend.modules.backoffice.billing.InvoicePdfRenderer;
import com.astraval.ecommercebackend.modules.backoffice.billing.InvoiceService;
import com.astraval.ecommercebackend.modules.backoffice.company.CompanyService;
import com.astraval.ecommercebackend.modules.backoffice.company.DeliveryPricingService;
import com.astraval.ecommercebackend.modules.backoffice.company.States;
import com.astraval.ecommercebackend.modules.backoffice.customer.BusinessCustomerService;
import com.astraval.ecommercebackend.modules.backoffice.customer.CustomerPriceHistoryRepository;
import com.astraval.ecommercebackend.modules.backoffice.inventory.StockMovementRepository;
import com.astraval.ecommercebackend.modules.backoffice.pricing.PriceChangeNoticeRepository;
import com.astraval.ecommercebackend.modules.backoffice.purchasing.PurchasingService;
import com.astraval.ecommercebackend.modules.backoffice.sales.BackofficeSalesService;
import com.astraval.ecommercebackend.modules.backoffice.vendor.VendorPriceHistoryRepository;
import static com.astraval.ecommercebackend.modules.backoffice.api.BackofficeDtos.*;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.http.*;
import com.astraval.ecommercebackend.common.util.*;
import com.astraval.ecommercebackend.modules.order.*;
import jakarta.validation.Valid;

@RestController
public class BackofficeController {
    private final PurchasingService purchasing;private final BusinessCustomerService customers;private final BackofficeSalesService sales;
    private final CompanyService company;private final OrderService orders;private final InvoiceService invoices;private final InvoicePdfRenderer pdf;
    private final PriceChangeNoticeRepository notices;private final StockMovementRepository movements;private final DeliveryPricingService delivery;private final CustomerPriceHistoryRepository customerPrices;private final VendorPriceHistoryRepository vendorPrices;
    public BackofficeController(PurchasingService purchasing,BusinessCustomerService customers,BackofficeSalesService sales,CompanyService company,
        OrderService orders,InvoiceService invoices,InvoicePdfRenderer pdf,PriceChangeNoticeRepository notices,StockMovementRepository movements,DeliveryPricingService delivery,CustomerPriceHistoryRepository customerPrices,VendorPriceHistoryRepository vendorPrices) {
        this.purchasing=purchasing;this.customers=customers;this.sales=sales;this.company=company;this.orders=orders;this.invoices=invoices;this.pdf=pdf;this.notices=notices;this.movements=movements;this.delivery=delivery;this.customerPrices=customerPrices;this.vendorPrices=vendorPrices;
    }
    private <T> ApiResponse<T> ok(T data){return ApiResponseFactory.ok(data,"Success");}
    @GetMapping("/api/admin/vendors") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object vendors(){return ok(purchasing.vendors());}
    @PostMapping("/api/admin/vendors") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object createVendor(@Valid @RequestBody VendorInput input){return ok(purchasing.saveVendor(null,input));}
    @PutMapping("/api/admin/vendors/{id}") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object updateVendor(@PathVariable Long id,@Valid @RequestBody VendorInput input){return ok(purchasing.saveVendor(id,input));}
    @GetMapping("/api/admin/vendors/{id}/products") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object prices(@PathVariable Long id){return ok(purchasing.prices(id));}
    @PutMapping("/api/admin/vendors/{id}/products") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object price(@PathVariable Long id,@Valid @RequestBody VendorPriceInput input){return ok(purchasing.savePrice(id,input));}
    @GetMapping("/api/admin/purchase-orders") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object purchases(@RequestParam(defaultValue="0") int page){return ok(purchasing.list(page));}
    @PostMapping("/api/admin/purchase-orders/place") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object placePurchase(@Valid @RequestBody PlacePurchaseInput input){return ok(purchasing.place(null,input));}
    @PutMapping("/api/admin/purchase-orders/{id}/place") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object editPlacedPurchase(@PathVariable Long id,@Valid @RequestBody PlacePurchaseInput input){return ok(purchasing.place(id,input));}
    @GetMapping("/api/admin/purchase-orders/{id}") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object purchase(@PathVariable Long id){return ok(purchasing.get(id));}
    @PostMapping("/api/admin/purchase-orders") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object createPurchase(@Valid @RequestBody PoInput input){return ok(purchasing.save(null,input));}
    @PutMapping("/api/admin/purchase-orders/{id}") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object updatePurchase(@PathVariable Long id,@Valid @RequestBody PoInput input){return ok(purchasing.save(id,input));}
    @PostMapping("/api/admin/purchase-orders/{id}/submit") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object submit(@PathVariable Long id){return ok(purchasing.submit(id));}
    @PostMapping("/api/admin/purchase-orders/{id}/receipts") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object receive(@PathVariable Long id,@Valid @RequestBody ReceiveInput input){return ok(purchasing.receive(id,input));}
    @GetMapping("/api/admin/purchase-orders/{id}/receipts") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object receipts(@PathVariable Long id){return ok(purchasing.receipts(id));}
    @PostMapping("/api/admin/purchase-orders/{id}/close") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object close(@PathVariable Long id,@RequestBody Map<String,String> input){return ok(purchasing.close(id,input.get("reason")));}
    @GetMapping("/api/admin/company-detail") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object company(){return ok(company.get());}
    @PutMapping("/api/admin/company-detail") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object company(@RequestBody CompanyService.Settings input){return ok(company.update(input));}
    @GetMapping("/api/admin/delivery-charges") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object deliveryCharges(){return ok(delivery.get());}
    @PutMapping("/api/admin/delivery-charges") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object deliveryCharges(@RequestBody DeliveryPricingService.Settings input){return ok(delivery.update(input));}
    @GetMapping("/api/backoffice/states") @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')") public Object states(){return ok(States.ALL);}
    @GetMapping("/api/backoffice/customers") @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')") public Object customers(@RequestParam(required=false) String q){return ok(customers.list(q));}
    @PostMapping("/api/backoffice/customers") @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')") public Object customer(@Valid @RequestBody CustomerInput input){return ok(customers.save(null,input));}
    @PutMapping("/api/backoffice/customers/{id}") @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')") public Object customer(@PathVariable Long id,@Valid @RequestBody CustomerInput input){return ok(customers.save(id,input));}
    @GetMapping("/api/backoffice/products") @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')") public Object products(@RequestParam(required=false) String q){return ok(sales.catalog(q));}
    @GetMapping("/api/admin/products/{id}/billing") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object billing(@PathVariable Long id){return ok(sales.billing(id));}
    @PutMapping("/api/admin/products/{id}/billing") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object metadata(@PathVariable Long id,@Valid @RequestBody ProductMetadata input){return ok(sales.metadata(id,input));}
    @PostMapping("/api/backoffice/orders/preview") @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')") public Object preview(@Valid @RequestBody SaleInput input){return ok(sales.preview(input));}
    @PostMapping("/api/backoffice/orders") @PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')") public Object sale(@Valid @RequestBody SaleInput input){return ok(orders.getOrderDetails(sales.create(input).getOrderId()));}
    @GetMapping("/api/admin/price-changes") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object changes(@RequestParam(defaultValue="0") int page){return ok(notices.findAll(org.springframework.data.domain.PageRequest.of(Math.max(page,0),30,org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC,"id"))));}
    @GetMapping("/api/admin/products/{id}/stock-movements") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object movements(@PathVariable Long id){return ok(movements.findTop100ByProductIdOrderByIdDesc(id));}
    @GetMapping("/api/admin/products/{id}/customer-price-history") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object customerPrices(@PathVariable Long id){return ok(customerPrices.findTop100ByProductIdOrderByIdDesc(id));}
    @GetMapping("/api/admin/products/{id}/vendor-price-history") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object vendorPrices(@PathVariable Long id){return ok(vendorPrices.findTop100ByProductIdOrderByIdDesc(id));}
    @GetMapping("/api/admin/products/{id}/profit-policy") @PreAuthorize("hasRole('SUPER_ADMIN')") public Object profitPolicy(@PathVariable Long id){return ok(sales.profitPolicy(id));}
    @GetMapping("/api/orders/{id}/invoice.pdf") public ResponseEntity<byte[]> bill(@PathVariable Long id) {
        var order=orders.getOrderDetails(id);var snapshot=invoices.printable(id);
        // A completed online payment is printed for reference; its gateway fees are the shop's cost and stay off the bill.
        var payment=order.payment();
        boolean paidOnline=payment!=null&&payment.gateway()!=null&&payment.gatewayPaymentId()!=null&&java.util.Set.of("SUCCESS","CAPTURED","PAID").contains(payment.status());
        String gateway=!paidOnline?null:"RAZORPAY".equals(payment.gateway())?"Razorpay":"CASHFREE".equals(payment.gateway())?"Cashfree":payment.gateway();
        var dispatch=new InvoicePdfRenderer.PrintDetails(order.courierName(),order.awbNumber(),gateway,paidOnline?payment.gatewayPaymentId():null);
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF).header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=\"invoice-"+id+".pdf\"")
            .cacheControl(CacheControl.noStore()).body(pdf.render(snapshot,dispatch));
    }
}
