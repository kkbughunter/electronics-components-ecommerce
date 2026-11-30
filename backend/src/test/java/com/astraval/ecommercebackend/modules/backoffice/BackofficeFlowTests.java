package com.astraval.ecommercebackend.modules.backoffice;
import com.astraval.ecommercebackend.modules.backoffice.billing.InvoicePdfRenderer;
import com.astraval.ecommercebackend.modules.backoffice.billing.InvoiceService;
import com.astraval.ecommercebackend.modules.backoffice.billing.TaxService;
import com.astraval.ecommercebackend.modules.backoffice.company.CompanyService;
import com.astraval.ecommercebackend.modules.backoffice.customer.BusinessCustomerService;
import com.astraval.ecommercebackend.modules.backoffice.inventory.StockMovementRepository;
import com.astraval.ecommercebackend.modules.backoffice.purchasing.PurchasingService;
import com.astraval.ecommercebackend.modules.backoffice.sales.BackofficeSalesService;
import com.astraval.ecommercebackend.modules.backoffice.vendor.Vendor;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static com.astraval.ecommercebackend.modules.backoffice.api.BackofficeDtos.*;
import java.math.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import com.astraval.ecommercebackend.modules.product.*;
import com.astraval.ecommercebackend.common.util.EmailUtil;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:backoffice;MODE=PostgreSQL;DB_CLOSE_DELAY=-1",
"spring.datasource.driver-class-name=org.h2.Driver","spring.datasource.username=sa","spring.datasource.password=",
"spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect","spring.jpa.hibernate.ddl-auto=create-drop","spring.sql.init.mode=never","spring.jpa.defer-datasource-initialization=false",
"r2.enabled=false","jwt.secret=test-secret-key-test-secret-key-123456"})
@org.springframework.test.context.event.RecordApplicationEvents
@WithMockUser(username="1",roles="SUPER_ADMIN")
class BackofficeFlowTests {
    @Autowired PurchasingService purchasing;@Autowired ProductRepository products;@Autowired CompanyService company;
    @Autowired BusinessCustomerService customers;@Autowired BackofficeSalesService sales;@Autowired InvoiceService invoices;
    @Autowired InvoicePdfRenderer renderer;@Autowired WebApplicationContext context;
    @Autowired com.astraval.ecommercebackend.modules.order.OrderService orderService;
    @Autowired org.springframework.test.context.event.ApplicationEvents events;
    @Autowired StockMovementRepository movements;
    @Autowired com.astraval.ecommercebackend.modules.user.UserRepository users;
    @Autowired com.astraval.ecommercebackend.modules.address.AddressRepository addresses;
    @Autowired com.astraval.ecommercebackend.modules.product.ProductService productService;
    @MockitoBean EmailUtil mail;
    @Autowired com.astraval.ecommercebackend.modules.order.OrderRepository analyticsOrders;
    @Autowired javax.sql.DataSource dataSource;
    @Test void mappingPreviouslyUnmappedItemThroughHttpCommitsAndCanBePurchased() throws Exception {
        var p=stockProduct("Unmapped ESP32",5,"10");
        new org.springframework.jdbc.core.JdbcTemplate(dataSource).update("update products set version=null where product_id=?",p.getProductId());
        var unaffected=stockProduct("Existing version",9,"10");
        var jdbc=new org.springframework.jdbc.core.JdbcTemplate(dataSource);
        jdbc.update("update products set version=7 where product_id=?",unaffected.getProductId());
        var migration=new org.springframework.jdbc.datasource.init.ResourceDatabasePopulator(new org.springframework.core.io.ClassPathResource("db/manual/V20261128__repair_product_versions.sql"));
        migration.execute(dataSource);
        migration.execute(dataSource);
        assertThat(jdbc.queryForObject("select version from products where product_id=?",Long.class,p.getProductId())).isZero();
        assertThat(jdbc.queryForObject("select version from products where product_id=?",Long.class,unaffected.getProductId())).isEqualTo(7L);
        assertThat(jdbc.queryForObject("select stock_quantity from products where product_id=?",Integer.class,unaffected.getProductId())).isEqualTo(9);
        var v=purchasing.saveVendor(null,new VendorInput("Mapping supplier",null,null,null,null,"33",null,true));
        var mvc=MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        String mapping="{\"productId\":"+p.getProductId()+",\"vendorProductName\":\"ESP32\",\"unit\":\"PCS\",\"piecesPerUnit\":1,\"unitPrice\":320,\"active\":true}";
        mvc.perform(put("/api/admin/vendors/"+v.getId()+"/products").contentType("application/json").content(mapping))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.unitPrice").value(320));
        mvc.perform(get("/api/admin/vendors/"+v.getId()+"/products"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data[0].productId").value(p.getProductId()));
        assertThat(products.findById(p.getProductId()).orElseThrow().getStockQuantity()).isEqualTo(5);
        String purchase="{\"order\":{\"vendorId\":"+v.getId()+",\"items\":[{\"productId\":"+p.getProductId()+",\"quantity\":50,\"unit\":\"PCS\",\"piecesPerUnit\":1,\"unitPrice\":320}]},\"deliveryPrice\":0,\"markReceived\":true,\"requestKey\":\""+UUID.randomUUID()+"\"}";
        mvc.perform(post("/api/admin/purchase-orders/place").contentType("application/json").content(purchase))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("RECEIVED"));
        assertThat(products.findById(p.getProductId()).orElseThrow().getStockQuantity()).isEqualTo(55);
    }
    @Test void piecePurchaseIncludesDeliveryUpdatesVendorPriceAndReceivesOnlyOnce() {
        var p=stockProduct("Piece purchase",5,"10");
        var v=purchasing.saveVendor(null,new VendorInput("Piece supplier",null,null,null,null,"33",null,true));
        purchasing.savePrice(v.getId(),new VendorPriceInput(p.getProductId(),p.getName(),"PCS",1,new BigDecimal("10"),true));
        var data=new PoInput(v.getId(),null,null,List.of(new PoLine(p.getProductId(),50,"PCS",1,new BigDecimal("12"))));
        var request=new PlacePurchaseInput(data,new BigDecimal("400"),true,UUID.randomUUID().toString(),null);
        var order=purchasing.place(null,request);
        assertThat(order.getStatus()).isEqualTo("RECEIVED");
        assertThat(order.getTotal()).isEqualByComparingTo("1000");
        assertThat(order.getDeliveryPrice()).isEqualByComparingTo("400");
        assertThat(products.findById(p.getProductId()).orElseThrow().getStockQuantity()).isEqualTo(55);
        assertThat(purchasing.prices(v.getId()).getFirst().getUnitPrice()).isEqualByComparingTo("12");
        assertThat(purchasing.place(null,request).getId()).isEqualTo(order.getId());
        assertThat(products.findById(p.getProductId()).orElseThrow().getStockQuantity()).isEqualTo(55);
        assertThatThrownBy(()->purchasing.place(order.getId(),new PlacePurchaseInput(data,BigDecimal.ZERO,false,UUID.randomUUID().toString(),order.getVersion()))).hasMessageContaining("unreceived");
    }
    @Test void unreceivedPurchaseCanBeEditedAndThenReceived() {
        var p=stockProduct("Unreceived piece",5,"10");
        var v=purchasing.saveVendor(null,new VendorInput("Unreceived supplier",null,null,null,null,"33",null,true));
        purchasing.savePrice(v.getId(),new VendorPriceInput(p.getProductId(),p.getName(),"PCS",1,new BigDecimal("10"),true));
        var data=new PoInput(v.getId(),null,null,List.of(new PoLine(p.getProductId(),50,"PCS",1,new BigDecimal("12"))));
        var order=purchasing.place(null,new PlacePurchaseInput(data,new BigDecimal("400"),false,UUID.randomUUID().toString(),null));
        assertThat(order.getStatus()).isEqualTo("ORDERED");
        assertThat(products.findById(p.getProductId()).orElseThrow().getStockQuantity()).isEqualTo(5);
        var current=purchasing.get(order.getId());
        purchasing.place(order.getId(),new PlacePurchaseInput(data,new BigDecimal("200"),true,UUID.randomUUID().toString(),current.getVersion()));
        assertThat(products.findById(p.getProductId()).orElseThrow().getStockQuantity()).isEqualTo(55);
        assertThat(purchasing.get(order.getId()).getTotal()).isEqualByComparingTo("800");
    }
    @Test void vendorAnalyticsNormalizesBoxesAndExcludesUnpaidAndCancelledSales() throws Exception {
        var product=stockProduct("Analytics component",20,"1");
        var vendor=purchasing.saveVendor(null,new VendorInput("Analytics supplier",null,null,null,null,"33",null,true));
        purchasing.savePrice(vendor.getId(),new VendorPriceInput(product.getProductId(),product.getName(),"BOX",10,new BigDecimal("80"),true));
        var po=purchasing.save(null,new PoInput(vendor.getId(),null,null,List.of(new PoLine(product.getProductId(),2,"BOX",10,new BigDecimal("80")))));
        purchasing.submit(po.getId());
        for(int n=0;n<3;n++) {
            var order=new com.astraval.ecommercebackend.modules.order.Order();
            order.setOrderNumber("AN-"+UUID.randomUUID());
            order.setPaymentStatus(n==2?com.astraval.ecommercebackend.modules.order.PaymentStatus.PENDING:com.astraval.ecommercebackend.modules.order.PaymentStatus.PAID);
            if(n==1)order.setStatus(com.astraval.ecommercebackend.modules.order.OrderStatus.CANCELLED);
            var line=new com.astraval.ecommercebackend.modules.order.OrderItem();
            line.setProduct(product);line.setProductName(product.getName());line.setOrder(order);
            line.setQuantity(3);line.setUnitPrice(new BigDecimal("25"));line.setLineTotal(new BigDecimal("75"));order.getItems().add(line);
            analyticsOrders.saveAndFlush(order);
        }
        var mvc=MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        mvc.perform(get("/api/admin/vendors/"+vendor.getId()+"/details"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.items[0].vendorPrice").value(8))
            .andExpect(jsonPath("$.data.items[0].sellingPrice").value(100))
            .andExpect(jsonPath("$.data.items[0].difference").value(92))
            .andExpect(jsonPath("$.data.items[0].unitsSold").value(3))
            .andExpect(jsonPath("$.data.purchaseOrders[0].items[0].orderedPieces").value(20));
        mvc.perform(get("/api/admin/vendor-items/"+product.getProductId()))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.months.length()").value(12))
            .andExpect(jsonPath("$.data.months[11].unitsSold").value(3))
            .andExpect(jsonPath("$.data.months[11].sellingPrice").value(25))
            .andExpect(jsonPath("$.data.months[11].vendorPrice").value(8))
            .andExpect(jsonPath("$.data.months[0].unitsSold").value(0));
        mvc.perform(get("/api/admin/vendor-items").with(user("2").roles("ADMIN"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/vendor-items/"+product.getProductId()).with(user("3").roles("USER"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/vendors/"+vendor.getId()+"/details").with(user("2").roles("ADMIN"))).andExpect(status().isForbidden());
    }
    @Test void receivesPartialShipmentsThenSellsImmediatelyAboveCostAndGeneratesImmutablePdf() throws Exception {
        var product=new Product();product.setName("ESP32 38 Pin Type-C");product.setPrice(new BigDecimal("450"));product.setGstPercentage(new BigDecimal("18"));product.setHsnCode("8542");product=products.saveAndFlush(product);
        var vendor=purchasing.saveVendor(null,new VendorInput("Electronics supplier",null,null,"9999999999","Chennai","33",null,true));
        purchasing.savePrice(vendor.getId(),new VendorPriceInput(product.getProductId(),"ESP32","PCS",1,new BigDecimal("330"),true));
        var po=purchasing.save(null,new PoInput(vendor.getId(),null,"Five boards",List.of(new PoLine(product.getProductId(),5,"PCS",1,new BigDecimal("330")))));
        assertThat(po.getTotal()).isEqualByComparingTo("1650");purchasing.submit(po.getId());po=purchasing.get(po.getId());
        var input=new ReceiveInput("receipt-"+UUID.randomUUID(),po.getVersion(),null,"SUP-101",false,List.of(new ReceiveLine(po.getItems().getFirst().getId(),product.getProductId(),2,"PCS",1,2,new BigDecimal("330"))));
        purchasing.receive(po.getId(),input);purchasing.receive(po.getId(),input);
        assertThat(products.findById(product.getProductId()).orElseThrow().getStockQuantity()).isEqualTo(2);
        po=purchasing.get(po.getId());assertThat(po.getStatus()).isEqualTo("PARTIALLY_RECEIVED");
        purchasing.receive(po.getId(),new ReceiveInput("receipt-"+UUID.randomUUID(),po.getVersion(),"Price increased",null,false,List.of(new ReceiveLine(po.getItems().getFirst().getId(),product.getProductId(),3,"PCS",1,3,new BigDecimal("340")))));
        assertThat(products.findById(product.getProductId()).orElseThrow().getStockQuantity()).isEqualTo(5);
        assertThat(purchasing.get(po.getId()).getStatus()).isEqualTo("RECEIVED");
        var buyer=customers.save(null,new CustomerInput("Test","School","SCHOOL","Maker School",null,"9999999998","Chennai","33",null,true));
        Long productId=product.getProductId();
        assertThatThrownBy(()->sales.create(new SaleInput("bad-"+UUID.randomUUID(),buyer.id(),List.of(new SaleLine(productId,1,new BigDecimal("340"))),BigDecimal.ZERO,"Negotiated","33",null)))
            .hasMessageContaining("above purchase cost");
        var request=new SaleInput("sale-"+UUID.randomUUID(),buyer.id(),List.of(new SaleLine(productId,2,new BigDecimal("400"))),BigDecimal.ZERO,"School discount","33",null);
        var order=sales.create(request);assertThat(sales.create(request).getOrderId()).isEqualTo(order.getOrderId());
        assertThat(products.findById(productId).orElseThrow().getStockQuantity()).isEqualTo(3);
        assertThat(order.getTotalAmount()).isEqualByComparingTo("944");
        var snapshot=invoices.snapshot(order.getOrderId());byte[] pdf=renderer.render(snapshot);
        try(var document=Loader.loadPDF(pdf)) {
            String text=new PDFTextStripper().getText(document);assertThat(text).contains("ESP32","944.00","Maker School","DEVELOPMENT");
            java.nio.file.Files.createDirectories(java.nio.file.Path.of("build/samples"));java.nio.file.Files.write(java.nio.file.Path.of("build/samples/backoffice-bill.pdf"),pdf);
            javax.imageio.ImageIO.write(new org.apache.pdfbox.rendering.PDFRenderer(document).renderImageWithDPI(0,110),"png",java.nio.file.Path.of("build/samples/backoffice-bill.png").toFile());
        }
        customers.save(buyer.id(),new CustomerInput("Changed","School","SCHOOL","Renamed School",null,"9999999998","Delhi","07",null,true));
        assertThat(invoices.snapshot(order.getOrderId()).buyerName()).isEqualTo("Maker School");
    }
    @Test void companyCostPolicyCanSelectLatestAverageOrHighest() {
        var p=new Product();p.setPurchaseCost(new BigDecimal("200"));p.setLatestPurchaseCost(new BigDecimal("150"));p.setAveragePurchaseCost(new BigDecimal("175"));
        for(var entry:Map.of("HIGHEST","200","LATEST","150","AVERAGE","175").entrySet()) {
            company.update(new CompanyService.Settings("Development store",null,null,null,null,null,false,true,entry.getKey(),"VP",null));
            assertThat(company.cost(p)).isEqualByComparingTo(entry.getValue());
        }
        company.update(new CompanyService.Settings("Development store",null,null,null,null,null,false,true,"HIGHEST","VP",null));
    }
    @Test void rolesProtectSupplierCostsAndCompanyConfiguration() throws Exception {
        var mvc=MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        for(String path:List.of("/api/admin/vendors","/api/admin/purchase-orders","/api/admin/company-detail")) {
            mvc.perform(get(path).with(user("2").roles("ADMIN"))).andExpect(status().isForbidden());
            mvc.perform(get(path).with(user("3").roles("USER"))).andExpect(status().isForbidden());
        }
        mvc.perform(get("/api/backoffice/customers").with(user("2").roles("ADMIN"))).andExpect(status().isOk());
        mvc.perform(get("/api/backoffice/customers").with(user("3").roles("USER"))).andExpect(status().isForbidden());
    }
    private Product stockProduct(String name,int stock,String cost) {
        var p=new Product();p.setName(name);p.setPrice(new BigDecimal("100"));p.setPurchaseCost(new BigDecimal(cost));
        p.setStockQuantity(stock);p.setHsnCode("8542");p.setGstPercentage(new BigDecimal("18"));return products.saveAndFlush(p);
    }
    private BusinessCustomerService.Buyer buyer() {
        return customers.save(null,new CustomerInput("Maker",null,"LOCAL",null,null,"9999999999","Billing Chennai","33",null,true));
    }
    @Test void backofficeCustomerIncludesRegistrationTimestampForAnalytics() {
        assertThat(buyer().createdAt()).isNotNull();
    }
    private SaleInput sale(Product p,Long customer,int quantity,String price,String key) {
        return new SaleInput(key,customer,List.of(new SaleLine(p.getProductId(),quantity,new BigDecimal(price))),BigDecimal.ZERO,"Negotiated","33",null);
    }
    @Test @WithMockUser(username="2",roles="ADMIN")
    void adminNegotiationFinalizesAndEmitsNoticeWithoutApprovalButCannotBreachCost() {
        var p=stockProduct("Negotiated board",5,"60");var b=buyer();
        var order=sales.create(sale(p,b.id(),2,"80","admin-"+UUID.randomUUID()));
        assertThat(order.getStockCommitted()).isTrue();assertThat(order.getStatus().name()).isEqualTo("PLACED");
        assertThat(events.stream(BackofficeSalesService.PriceChangedEvent.class).count()).isEqualTo(1);
        assertThat(events.stream(com.astraval.ecommercebackend.modules.order.OrderPlacedEvent.class).count()).isEqualTo(1);
        assertThatThrownBy(()->sales.create(new SaleInput("bad-discount-"+UUID.randomUUID(),b.id(),List.of(new SaleLine(p.getProductId(),1,new BigDecimal("80"))),new BigDecimal("20"),"Negotiated","33",null))).hasMessageContaining("above purchase cost");
        assertThat(products.findById(p.getProductId()).orElseThrow().getStockQuantity()).isEqualTo(3);
    }
    @Test void failedReceiptRollsBackEveryLineAndChangedRetryIsRejected() {
        var first=stockProduct("First",0,"10");var second=stockProduct("Second",0,"10");
        var v=purchasing.saveVendor(null,new VendorInput("Rollback supplier",null,null,null,null,"33",null,true));
        for(var p:List.of(first,second))purchasing.savePrice(v.getId(),new VendorPriceInput(p.getProductId(),p.getName(),"PCS",1,new BigDecimal("10"),true));
        var po=purchasing.save(null,new PoInput(v.getId(),null,null,List.of(new PoLine(first.getProductId(),5,"PCS",1,new BigDecimal("10")),new PoLine(second.getProductId(),5,"PCS",1,new BigDecimal("10")))));
        purchasing.submit(po.getId());po=purchasing.get(po.getId());Long id=po.getId();Long version=po.getVersion();
        var rows=List.of(new ReceiveLine(po.getItems().get(0).getId(),first.getProductId(),2,"PCS",1,2,new BigDecimal("10")),new ReceiveLine(po.getItems().get(1).getId(),second.getProductId(),6,"PCS",1,6,new BigDecimal("10")));
        assertThatThrownBy(()->purchasing.receive(id,new ReceiveInput("failed-"+UUID.randomUUID(),version,null,null,false,rows))).hasMessageContaining("exceeds");
        assertThat(products.findById(first.getProductId()).orElseThrow().getStockQuantity()).isZero();
        assertThat(purchasing.get(id).getItems()).allMatch(i->i.getFulfilledPieces()==0);
        assertThat(purchasing.receipts(id)).isEmpty();
        String key="good-"+UUID.randomUUID();var input=new ReceiveInput(key,version,null,null,false,List.of(rows.getFirst()));
        purchasing.receive(id,input);assertThatThrownBy(()->purchasing.receive(id,new ReceiveInput(key,version,"Changed",null,false,List.of(rows.getFirst())))).hasMessageContaining("different data");
        assertThatThrownBy(()->purchasing.receive(id,new ReceiveInput("stale-"+UUID.randomUUID(),version,null,null,false,List.of(rows.getFirst())))).hasMessageContaining("reload");
    }
    @Test void receivesSubstituteAndBoxConversionThenClosesOutstandingBalance() {
        var ordered=stockProduct("Unavailable board",0,"10");var substitute=stockProduct("Replacement board",0,"10");
        var v=purchasing.saveVendor(null,new VendorInput("Substitute supplier",null,null,null,null,"33",null,true));
        for(var p:List.of(ordered,substitute))purchasing.savePrice(v.getId(),new VendorPriceInput(p.getProductId(),p.getName(),"PCS",1,new BigDecimal("10"),true));
        var po=purchasing.save(null,new PoInput(v.getId(),null,null,List.of(new PoLine(ordered.getProductId(),10,"PCS",1,new BigDecimal("10")))));
        purchasing.submit(po.getId());po=purchasing.get(po.getId());
        purchasing.receive(po.getId(),new ReceiveInput("sub-"+UUID.randomUUID(),po.getVersion(),"Vendor substituted one box; remainder unavailable",null,true,List.of(new ReceiveLine(po.getItems().getFirst().getId(),substitute.getProductId(),1,"BOX",4,5,new BigDecimal("60")))));
        assertThat(products.findById(ordered.getProductId()).orElseThrow().getStockQuantity()).isZero();
        var received=products.findById(substitute.getProductId()).orElseThrow();assertThat(received.getStockQuantity()).isEqualTo(4);assertThat(received.getLatestPurchaseCost()).isEqualByComparingTo("15");
        assertThat(purchasing.get(po.getId()).getStatus()).isEqualTo("CLOSED");
    }
    @Test void invoiceFailureRollsBackStockAndSuccessfulBillKeepsOriginalSellerAndBuyer() throws Exception {
        var p=stockProduct("Missing HSN",3,"20");p.setHsnCode(null);products.saveAndFlush(p);var b=buyer();
        company.update(new CompanyService.Settings("Registered seller","Seller Chennai","33","33ABCDE1234F1Z5",null,null,true,true,"HIGHEST","VP","Declaration"));
        try {
            var request=sale(p,b.id(),1,"100","live-"+UUID.randomUUID());
            assertThatThrownBy(()->sales.create(request)).hasMessageContaining("HSN");
            assertThat(products.findById(p.getProductId()).orElseThrow().getStockQuantity()).isEqualTo(3);
            assertThat(movements.findTop100ByProductIdOrderByIdDesc(p.getProductId())).isEmpty();
            sales.metadata(p.getProductId(),new ProductMetadata("8542","PCS"));var order=sales.create(request);
            assertThat(invoices.snapshot(order.getOrderId()).quote().cgst()).isEqualByComparingTo("9");
            assertThat(invoices.snapshot(order.getOrderId()).quote().sgst()).isEqualByComparingTo("9");
            var auth=org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
            var mvc=MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
            mvc.perform(get("/api/orders/"+order.getOrderId()+"/invoice.pdf").with(user("9999").roles("USER"))).andExpect(status().isUnauthorized());
            mvc.perform(get("/api/orders/"+order.getOrderId()+"/invoice.pdf").with(user("2").roles("ADMIN"))).andExpect(status().isOk()).andExpect(content().contentType("application/pdf"));
            org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(auth);
            company.update(new CompanyService.Settings("Changed seller","Delhi","07","07ABCDE1234F1Z5",null,null,true,true,"HIGHEST","VP","Changed"));
            assertThat(invoices.snapshot(order.getOrderId()).seller().name()).isEqualTo("Registered seller");
            orderService.cancelOrder(order.getOrderId(),null);
            assertThat(products.findById(p.getProductId()).orElseThrow().getStockQuantity()).isEqualTo(3);
            assertThatThrownBy(()->orderService.cancelOrder(order.getOrderId(),null)).hasMessageContaining("already cancelled");
            assertThat(products.findById(p.getProductId()).orElseThrow().getStockQuantity()).isEqualTo(3);
        } finally {company.update(new CompanyService.Settings("Development store",null,null,null,null,null,false,true,"HIGHEST","VP",null));}
    }
    @Test void concurrentSalesCannotOversellLastPiece() throws Exception {
        var p=stockProduct("Last piece",1,"20");var customer=buyer();var gate=new java.util.concurrent.CountDownLatch(1);
        try(var executor=java.util.concurrent.Executors.newFixedThreadPool(2)) {
            var futures=new ArrayList<java.util.concurrent.Future<Boolean>>();
            for(int i=0;i<2;i++)futures.add(executor.submit(()->{
                var auth=new org.springframework.security.authentication.UsernamePasswordAuthenticationToken("1","unused",List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_SUPER_ADMIN")));
                org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(auth);
                try {gate.await();sales.create(sale(p,customer.id(),1,"100","race-"+UUID.randomUUID()));return true;}
                catch(com.astraval.ecommercebackend.common.exception.BadRequestException expected){assertThat(expected.getMessage()).contains("Insufficient stock");return false;}
                finally {org.springframework.security.core.context.SecurityContextHolder.clearContext();}
            }));
            gate.countDown();int successes=0;for(var f:futures)if(f.get(15,java.util.concurrent.TimeUnit.SECONDS))successes++;
            assertThat(successes).isEqualTo(1);assertThat(products.findById(p.getProductId()).orElseThrow().getStockQuantity()).isZero();
        }
    }
    @Test void onlineOrderUsesShippingStateForIgstAndPreservesBillingAddress() {
        var p=stockProduct("Online board",4,"20");var u=new com.astraval.ecommercebackend.modules.user.User();u.setEmail(UUID.randomUUID()+"@example.test");u.setPassword("test");u.setPhoneNumber("9999999999");u=users.saveAndFlush(u);
        var billing=new com.astraval.ecommercebackend.modules.address.Address();billing.setUser(u);billing.setAddressType(com.astraval.ecommercebackend.modules.address.AddressType.BILLING);billing.setFullName("Buyer name");billing.setLine1("Billing Chennai");billing.setCity("Chennai");billing.setState("Tamil Nadu");billing.setCountry("India");billing.setPostalCode("600001");billing=addresses.saveAndFlush(billing);
        var shipping=new com.astraval.ecommercebackend.modules.address.Address();shipping.setUser(u);shipping.setAddressType(com.astraval.ecommercebackend.modules.address.AddressType.SHIPPING);shipping.setFullName("Recipient");shipping.setLine1("Delivery Bangalore");shipping.setCity("Bangalore");shipping.setState("Karnataka");shipping.setCountry("India");shipping.setPostalCode("560001");shipping=addresses.saveAndFlush(shipping);
        u.setDefaultBillingAddressId(billing.getAddressId());u.setDefaultShippingAddressId(shipping.getAddressId());users.saveAndFlush(u);
        company.update(new CompanyService.Settings("Seller","Chennai","33",null,null,null,false,true,"HIGHEST","VP",null));
        var previous=org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(u.getUserId().toString(),"unused",List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_USER"))));
        try {
            var quote=orderService.prepareCheckout(u.getUserId(),List.of(new com.astraval.ecommercebackend.modules.order.dto.PlaceOrderItemRequest(p.getProductId(),2)));
            var order=orderService.finalizePaidCheckout(u.getUserId(),quote,"test-paid-"+UUID.randomUUID());
            assertThat(order.taxBreakdown().igst()).isEqualByComparingTo("36");assertThat(order.taxBreakdown().cgst()).isZero();
            var invoice=invoices.snapshot(order.orderId());assertThat(invoice.buyerAddress()).contains("Billing Chennai");assertThat(invoice.deliveryAddress()).contains("Delivery Bangalore");
        } finally {org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(previous);company.update(new CompanyService.Settings("Development store",null,null,null,null,null,false,true,"HIGHEST","VP",null));}
    }

    @Test void staleCatalogStockCannotOverwriteASale() {
        var p=stockProduct("Catalog concurrency",10,"20");var b=buyer();
        sales.create(sale(p,b.id(),2,"100","stock-edit-"+UUID.randomUUID()));
        var request=new com.astraval.ecommercebackend.modules.product.dto.UpdateProductRequest(p.getName(),null,p.getPrice(),p.getPrice(),p.getGstPercentage(),12,BigDecimal.ZERO,BigDecimal.ZERO,BigDecimal.ZERO,null,null,null,10);
        assertThatThrownBy(()->productService.updateProduct(p.getProductId(),request)).hasMessageContaining("Stock changed");
        assertThat(products.findById(p.getProductId()).orElseThrow().getStockQuantity()).isEqualTo(8);
    }
    @Test void multipagePdfRepeatsItemHeadersAndContainsTheLastProduct() throws Exception {
        var lines=new ArrayList<TaxService.Input>();
        for(long i=1;i<=100;i++)lines.add(new TaxService.Input(i,"Long product description "+i+" Arduino development board", "8542","PCS",1,new BigDecimal("100"),new BigDecimal("100"),new BigDecimal("18"),BigDecimal.ONE));
        var quote=new TaxService().calculate(lines,BigDecimal.ZERO,"33","33");
        var bill=new InvoiceService.Snapshot("VP/2627/001000","2026-11-13","ORD-1000",new InvoiceService.Seller("Seller","Chennai","33","33ABCDE1234F1Z5",null,null,"Declaration"),"Buyer","Buyer address",null,"33",quote,BigDecimal.ZERO,quote.total(),false,"PENDING","Delivery address");
        try(var pdf=Loader.loadPDF(renderer.render(bill))) {
            assertThat(pdf.getNumberOfPages()).isGreaterThan(2);String text=new PDFTextStripper().getText(pdf);
            assertThat(text).contains("description 100","11,800".replace(",",""));
            assertThat(text.split("Description of goods",-1).length).isGreaterThan(2);
        }
    }

    @Test void everyPartialReceiptAdvancesVersionEvenWhenStatusDoesNotChange() {
        var p=stockProduct("Repeated partial deliveries",0,"10");var v=purchasing.saveVendor(null,new VendorInput("Partial supplier",null,null,null,null,"33",null,true));
        purchasing.savePrice(v.getId(),new VendorPriceInput(p.getProductId(),p.getName(),"PCS",1,new BigDecimal("10"),true));
        var po=purchasing.save(null,new PoInput(v.getId(),null,null,List.of(new PoLine(p.getProductId(),10,"PCS",1,new BigDecimal("10")))));
        purchasing.submit(po.getId());po=purchasing.get(po.getId());Long id=po.getId();
        var line=new ReceiveLine(po.getItems().getFirst().getId(),p.getProductId(),1,"PCS",1,1,new BigDecimal("10"));
        purchasing.receive(id,new ReceiveInput("partial-a-"+UUID.randomUUID(),po.getVersion(),null,null,false,List.of(line)));
        po=purchasing.get(id);Long previous=po.getVersion();
        purchasing.receive(id,new ReceiveInput("partial-b-"+UUID.randomUUID(),previous,null,null,false,List.of(line)));
        assertThat(purchasing.get(id).getVersion()).isGreaterThan(previous);
        assertThatThrownBy(()->purchasing.receive(id,new ReceiveInput("partial-stale-"+UUID.randomUUID(),previous,null,null,false,List.of(line)))).hasMessageContaining("reload");
        assertThat(products.findById(p.getProductId()).orElseThrow().getStockQuantity()).isEqualTo(2);
    }

    @Test void cancellationRestoresOriginalWeightedCostAfterCheaperReplenishment() {
        var p=stockProduct("Costed board",10,"200");p.setAveragePurchaseCost(new BigDecimal("200"));p.setLatestPurchaseCost(new BigDecimal("200"));p=products.saveAndFlush(p);
        company.update(new CompanyService.Settings("Development store",null,null,null,null,null,false,true,"AVERAGE","VP",null));
        try {
            var order=sales.create(sale(p,buyer().id(),10,"300","cost-return-"+UUID.randomUUID()));
            var v=purchasing.saveVendor(null,new VendorInput("Cheaper supplier",null,null,null,null,"33",null,true));
            purchasing.savePrice(v.getId(),new VendorPriceInput(p.getProductId(),p.getName(),"PCS",1,new BigDecimal("100"),true));
            var po=purchasing.save(null,new PoInput(v.getId(),null,null,List.of(new PoLine(p.getProductId(),10,"PCS",1,new BigDecimal("100")))));
            purchasing.submit(po.getId());po=purchasing.get(po.getId());
            purchasing.receive(po.getId(),new ReceiveInput("cost-receipt-"+UUID.randomUUID(),po.getVersion(),null,null,false,List.of(new ReceiveLine(po.getItems().getFirst().getId(),p.getProductId(),10,"PCS",1,10,new BigDecimal("100")))));
            assertThat(products.findById(p.getProductId()).orElseThrow().getAveragePurchaseCost()).isEqualByComparingTo("100");
            orderService.cancelOrder(order.getOrderId(),null);
            var restored=products.findById(p.getProductId()).orElseThrow();assertThat(restored.getStockQuantity()).isEqualTo(20);
            assertThat(restored.getAveragePurchaseCost()).isEqualByComparingTo("150");
            assertThat(restored.getLatestPurchaseCost()).isEqualByComparingTo("100");
            assertThat(company.cost(restored)).isEqualByComparingTo("150");
            assertThatThrownBy(()->sales.create(sale(restored,buyer().id(),1,"150","cost-floor-"+UUID.randomUUID()))).hasMessageContaining("above purchase cost");
        } finally {company.update(new CompanyService.Settings("Development store",null,null,null,null,null,false,true,"HIGHEST","VP",null));}
    }

    @Test void liveInvoiceRejectsUnsupportedIdentityCharactersBeforeCommittingSale() {
        var p=stockProduct("Supported product",2,"20");var b=customers.save(null,new CustomerInput("\u0ba4\u0bae\u0bbf\u0bb4\u0bcd",null,"LOCAL",null,null,"9999999999","Chennai","33",null,true));
        company.update(new CompanyService.Settings("Registered seller","Chennai","33","33ABCDE1234F1Z5",null,null,true,true,"HIGHEST","VP","Declaration"));
        try {
            assertThatThrownBy(()->sales.create(sale(p,b.id(),1,"100","unsupported-"+UUID.randomUUID()))).hasMessageContaining("unsupported by the bill font");
            assertThat(products.findById(p.getProductId()).orElseThrow().getStockQuantity()).isEqualTo(2);
        } finally {company.update(new CompanyService.Settings("Development store",null,null,null,null,null,false,true,"HIGHEST","VP",null));}
    }

}
