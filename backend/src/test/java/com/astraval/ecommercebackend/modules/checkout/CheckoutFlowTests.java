package com.astraval.ecommercebackend.modules.checkout;
import com.astraval.ecommercebackend.modules.backoffice.billing.InvoiceRepository;
import com.astraval.ecommercebackend.modules.backoffice.billing.InvoiceService;
import com.astraval.ecommercebackend.modules.backoffice.company.CompanyService;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import java.math.BigDecimal;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.bean.override.mockito.*;
import org.springframework.test.context.event.*;
import com.astraval.ecommercebackend.common.util.EmailUtil;
import com.astraval.ecommercebackend.modules.address.*;
import com.astraval.ecommercebackend.modules.cart.*;
import com.astraval.ecommercebackend.modules.cart.dto.*;
import com.astraval.ecommercebackend.modules.coupon.CouponService;
import com.astraval.ecommercebackend.modules.order.*;
import com.astraval.ecommercebackend.modules.payment.*;
import com.astraval.ecommercebackend.modules.product.*;
import com.astraval.ecommercebackend.modules.user.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:paid-checkout;MODE=PostgreSQL;DB_CLOSE_DELAY=-1;LOCK_TIMEOUT=15000",
    "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect", "spring.jpa.hibernate.ddl-auto=create-drop",
    "spring.sql.init.mode=never", "spring.jpa.defer-datasource-initialization=false", "r2.enabled=false",
    "jwt.secret=test-secret-key-test-secret-key-123456"
})
@RecordApplicationEvents
class CheckoutFlowTests {
    @Autowired CartService carts;
    @Autowired CheckoutService checkouts;
    @Autowired CheckoutSessionRepository sessions;
    @Autowired CheckoutQueueRepository checkoutQueue;
    @Autowired ProductRepository products;
    @Autowired UserRepository users;
    @Autowired AddressRepository addresses;
    @Autowired OrderRepository orders;
    @Autowired OrderService orderService;
    @Autowired InvoiceRepository invoices;
    @Autowired PaymentTransactionRepository payments;
    @Autowired CompanyService company;
    @Autowired ApplicationEvents events;
    @MockitoBean CheckoutGatewayClient gateway;
    @MockitoBean GatewaySettingsService settings;
    @MockitoBean CouponService couponService;
    @MockitoBean EmailUtil mail;
    @MockitoSpyBean InvoiceService invoiceService;
    User user;
    Product product, other;

    @BeforeEach void fixture() {
        user = new User(); user.setEmail(UUID.randomUUID()+"@example.com"); user.setPassword("test"); user.setPhoneNumber("9999999999"); user=users.saveAndFlush(user);
        auth(user.getUserId(), "USER");
        var billing = address(AddressType.BILLING, "Billing Chennai", "Tamil Nadu", "600001");
        var shipping = address(AddressType.SHIPPING, "Delivery Bangalore", "Karnataka", "560001");
        user.setDefaultBillingAddressId(billing.getAddressId()); user.setDefaultShippingAddressId(shipping.getAddressId()); users.saveAndFlush(user);
        company.update(new CompanyService.Settings("Seller", "Chennai", "33", null, null, null, false, true, "HIGHEST", "VP", null));
        product = product("Board", 10); other = product("Other board", 5);
        carts.addItem(new AddCartItemRequest(product.getProductId(), 2));
        carts.addItem(new AddCartItemRequest(other.getProductId(), 1));
        when(gateway.create(any(), anyString())).thenAnswer(inv -> new CheckoutGatewayClient.Session("order_"+UUID.randomUUID().toString().replace("-",""), "session_test"));
        when(gateway.capturedPayment(any())).thenReturn(Optional.empty());
        when(gateway.keyId()).thenReturn("rzp_test"); when(gateway.cashfreeMode()).thenReturn("sandbox");
        when(settings.feePercentage(PaymentGateway.RAZORPAY)).thenReturn(new BigDecimal("2.00"));
        when(settings.feePercentage(PaymentGateway.CASHFREE)).thenReturn(new BigDecimal("1.95"));
        when(settings.feeBreakdown(any(), any())).thenCallRealMethod();
        when(settings.customerFee(any(), any())).thenCallRealMethod();
    }
    @AfterEach void clearAuth() { SecurityContextHolder.clearContext(); }

    @Test void checkoutRejectsShippingAddressOutsideIndia() {
        var shipping = addresses.findById(user.getDefaultShippingAddressId()).orElseThrow();
        shipping.setState("California");
        addresses.saveAndFlush(shipping);
        var request = new CheckoutCartRequest(List.of(product.getProductId()), PaymentGateway.RAZORPAY, null, ShippingMethod.ST_PROFESSIONAL_COURIER);
        assertThatThrownBy(() -> carts.checkout(request)).hasMessageContaining("valid state of India");
    }

    @Test void openingAbandoningAndRetryingPaymentPreservesCartStockAndOrderCounts() {
        long count=orders.count(), invoiceCount=invoices.count();
        var first=start(PaymentGateway.RAZORPAY);
        assertThat(first.order()).isNull(); assertThat(first.status()).isEqualTo("PENDING");
        assertThat(checkouts.verify(first.checkoutId()).status()).isEqualTo("PENDING");
        var retry=start(PaymentGateway.RAZORPAY);
        assertThat(retry.checkoutId()).isEqualTo(first.checkoutId());
        verify(gateway,times(1)).create(any(),anyString());
        assertThat(orders.count()).isEqualTo(count); assertThat(invoices.count()).isEqualTo(invoiceCount);
        assertThat(stock()).isEqualTo(10); assertThat(carts.getMyCart().totalItems()).isEqualTo(3);
        assertThat(events.stream(OrderPlacedEvent.class).count()).isZero();
    }

    @Test void capturedPaymentCreatesOnePaidOrderAndRemovesOnlyPurchasedQuantities() {
        var session=start(PaymentGateway.RAZORPAY); long count=orders.count();
        carts.updateItemQuantity(product.getProductId(), new UpdateCartItemRequest(4));
        // Quote and destination are immutable even if catalog and profile change while the SDK is open.
        product.setPrice(new BigDecimal("300")); products.saveAndFlush(product);
        user.setDefaultShippingAddressId(user.getDefaultBillingAddressId()); users.saveAndFlush(user);
        paid();
        var completed=checkouts.verify(session.checkoutId());
        assertThat(completed.status()).isEqualTo("COMPLETED");
        assertThat(checkouts.verify(session.checkoutId()).order()).isEqualTo(completed.order());
        assertThat(orders.count()).isEqualTo(count+1); assertThat(stock()).isEqualTo(8);
        var order=orderService.getOrderDetails(completed.order().orderId());
        assertThat(order.paymentStatus()).isEqualTo(PaymentStatus.PAID);
        assertThat(order.totalAmount()).isEqualByComparingTo(session.baseTotalAmount());
        assertThat(order.items().getFirst().unitPrice()).isEqualByComparingTo("100");
        assertThat(order.taxBreakdown().igst()).isEqualByComparingTo("36");
        var invoice=invoiceService.snapshot(order.orderId());
        assertThat(invoice.paymentStatus()).isEqualTo("PAID");
        assertThat(invoice.deliveryAddress()).contains("Delivery Bangalore");
        assertThat(invoice.buyerAddress()).contains("Billing Chennai");
        // Addresses without a phone fall back to the account phone; the bill-to e-mail is the account's.
        assertThat(invoice.buyerPhone()).isEqualTo("9999999999");assertThat(invoice.shipToPhone()).isEqualTo("9999999999");
        assertThat(invoice.buyerEmail()).isEqualTo(user.getEmail());assertThat(invoice.shipToName()).isEqualTo("Customer");
        assertThat(carts.getMyCart().totalItems()).isEqualTo(3); // Two added pieces plus the unselected product.
        assertThat(payments.findByOrderOrderIdOrderByCreatedDtDesc(order.orderId())).hasSize(1);
        assertThat(events.stream(OrderPlacedEvent.class).count()).isEqualTo(1);
    }

    @Test void cashfreeSuccessUsesTheSamePaidFinalization() {
        var session=start(PaymentGateway.CASHFREE); paid();
        var result=checkouts.verify(session.checkoutId());
        assertThat(result.status()).isEqualTo("COMPLETED");
        assertThat(payments.findByOrderOrderIdOrderByCreatedDtDesc(result.order().orderId()).getFirst().getGateway()).isEqualTo(PaymentGateway.CASHFREE);
        assertThat(stock()).isEqualTo(8); assertThat(carts.getMyCart().totalItems()).isEqualTo(1);
    }

    @Test void quoteAndCheckoutChargeTheSelectedGatewayFee() {
        var quote = checkouts.quote(carts.getMyCart().items().stream()
                .filter(item -> item.productId().equals(product.getProductId()))
                .map(item -> new com.astraval.ecommercebackend.modules.order.dto.PlaceOrderItemRequest(item.productId(), item.quantity()))
                .toList(), PaymentGateway.RAZORPAY);

        assertThat(quote.totalItems()).isEqualTo(2);
        assertThat(quote.subtotalAmount()).isEqualByComparingTo("200.00");
        assertThat(quote.taxAmount()).isEqualByComparingTo("36.00");
        assertThat(quote.paymentFeePercentage()).isEqualByComparingTo("2.00");
        assertThat(quote.shippingFee()).isEqualByComparingTo("85.00");
        assertThat(quote.paymentFeeAmount()).isEqualByComparingTo("6.42");
        assertThat(quote.paymentFeeGstPercentage()).isEqualByComparingTo("18.00");
        assertThat(quote.paymentFeeGstAmount()).isEqualByComparingTo("1.16");
        assertThat(quote.totalAmount()).isEqualByComparingTo("328.58");

        var checkout = start(PaymentGateway.RAZORPAY);
        assertThat(checkout.baseTotalAmount()).isEqualByComparingTo("321.00");
        assertThat(checkout.paymentFeeAmount()).isEqualByComparingTo("6.42");
        assertThat(checkout.paymentFeeGstAmount()).isEqualByComparingTo("1.16");
        assertThat(checkout.totalAmount()).isEqualByComparingTo("328.58");
        verify(gateway).create(argThat(session -> session.getAmount().compareTo(new BigDecimal("328.58")) == 0), anyString());
    }

    @Test void cartAndCheckoutChargeTheShippingStatesFixedDeliveryPrice() {
        var request = new CheckoutCartRequest(List.of(product.getProductId()), PaymentGateway.RAZORPAY, null);
        assertThat(carts.getMyCart().shippingFee()).isEqualByComparingTo("85.00");
        assertThat(carts.quote(request).shippingFee()).isEqualByComparingTo("85.00");

        var shipping = addresses.findById(user.getDefaultShippingAddressId()).orElseThrow();
        shipping.setState("Tamilnadu"); // Typed freely by the customer; still Tamil Nadu.
        addresses.saveAndFlush(shipping);
        carts.updateItemQuantity(product.getProductId(), new UpdateCartItemRequest(5));
        assertThat(carts.getMyCart().shippingFee()).isEqualByComparingTo("65.00");
        assertThat(carts.quote(request).shippingFee()).isEqualByComparingTo("65.00");
        assertThat(carts.quote(request).taxAmount()).isEqualByComparingTo("90.00");
    }

    @Test void checkoutRejectsCartsAboveTheDeliveryWeightLimit() {
        product.setWeightKg(new BigDecimal("2.000")); products.saveAndFlush(product); // Two pieces weigh 4 kg.
        assertThat(carts.getMyCart().shippingFee()).isEqualByComparingTo("85.00");
        assertThatThrownBy(this::startDefault).hasMessageContaining("above 3 kg");
    }

    @Test void freeDeliveryCouponDiscountsShippingBeforeProviderFeeAndFeeGst() {
        when(couponService.validateForQuote(eq("SHIP-FREE"), eq(user.getUserId()),
                argThat(value -> value.compareTo(new BigDecimal("200.00")) == 0),
                argThat(value -> value.compareTo(new BigDecimal("85.00")) == 0), any()))
                .thenReturn(new CouponService.CouponApplication(11L, "SHIP-FREE",
                        new BigDecimal("85.00"), new BigDecimal("85.00")));

        var quote = carts.quote(new CheckoutCartRequest(List.of(product.getProductId()),
                PaymentGateway.RAZORPAY, "SHIP-FREE"));

        assertThat(quote.couponCode()).isEqualTo("SHIP-FREE");
        assertThat(quote.shippingFee()).isEqualByComparingTo("85.00");
        assertThat(quote.discountAmount()).isEqualByComparingTo("85.00");
        assertThat(quote.taxAmount()).isEqualByComparingTo("36.00");
        assertThat(quote.baseTotalAmount()).isEqualByComparingTo("236.00");
        assertThat(quote.paymentFeeAmount()).isEqualByComparingTo("4.72");
        assertThat(quote.paymentFeeGstAmount()).isEqualByComparingTo("0.85");
        assertThat(quote.totalAmount()).isEqualByComparingTo("241.57");
    }

    @Test void checkoutReservesCouponAndRedeemsItOnceAfterPayment() {
        var application = new CouponService.CouponApplication(11L, "SHIP-FREE",
                new BigDecimal("85.00"), new BigDecimal("85.00"));
        when(couponService.reserve(eq("SHIP-FREE"), eq(user.getUserId()),
                argThat(value -> value.compareTo(new BigDecimal("200.00")) == 0),
                argThat(value -> value.compareTo(new BigDecimal("85.00")) == 0),
                anyString(), any(), any())).thenReturn(application);

        var checkout = carts.checkout(new CheckoutCartRequest(List.of(product.getProductId()),
                PaymentGateway.RAZORPAY, "SHIP-FREE", ShippingMethod.ONLINE_COURIER));
        assertThat(checkout.baseTotalAmount()).isEqualByComparingTo("236.00");
        assertThat(checkout.totalAmount()).isEqualByComparingTo("241.57");
        verify(couponService).reserve(eq("SHIP-FREE"), eq(user.getUserId()), any(), any(),
                eq(checkout.checkoutId()), any(), any());

        paid();
        var completed = checkouts.verify(checkout.checkoutId());
        assertThat(orders.findById(completed.order().orderId()).orElseThrow().getCouponCode()).isEqualTo("SHIP-FREE");
        assertThat(orders.findById(completed.order().orderId()).orElseThrow().getShippingMethod()).isEqualTo(ShippingMethod.ONLINE_COURIER);
        checkouts.verify(checkout.checkoutId());
        verify(couponService, times(1)).redeem(eq(checkout.checkoutId()),
                eq(completed.order().orderId()), any());
    }

    @Test void existingCheckoutCannotOverrideANewGatewayOrCouponChoice() {
        var first = start(PaymentGateway.RAZORPAY);

        assertThatThrownBy(() -> carts.checkout(new CheckoutCartRequest(List.of(product.getProductId()),
                PaymentGateway.CASHFREE, null, ShippingMethod.ST_PROFESSIONAL_COURIER)))
                .hasMessageContaining("Resume or close");
        assertThatThrownBy(() -> carts.checkout(new CheckoutCartRequest(List.of(product.getProductId()),
                PaymentGateway.RAZORPAY, "SHIP-FREE", ShippingMethod.ST_PROFESSIONAL_COURIER)))
                .hasMessageContaining("Resume or close");
        assertThat(checkouts.get(first.checkoutId()).status()).isEqualTo("PENDING");
    }

    @Test void paidStockConflictIsDurableAndCanBeFulfilledAfterRestockWithoutPayingAgain() {
        var session=start(PaymentGateway.RAZORPAY); long count=orders.count();
        product.setStockQuantity(1); products.saveAndFlush(product); paid();
        var held=checkouts.verify(session.checkoutId());
        assertThat(held.status()).isEqualTo("PAID_REVIEW"); assertThat(held.order()).isNull();
        assertThat(orders.count()).isEqualTo(count); assertThat(stock()).isEqualTo(1);
        assertThat(carts.getMyCart().totalItems()).isEqualTo(3);
        assertThat(sessions.findById(session.checkoutId()).orElseThrow().getPaidAt()).isNotNull();
        auth(user.getUserId(), "ADMIN"); assertThat(checkouts.reviews()).anyMatch(r -> r.checkoutId().equals(session.checkoutId()));
        product = products.findById(product.getProductId()).orElseThrow();
        product.setStockQuantity(3); products.saveAndFlush(product);
        assertThat(checkouts.retry(session.checkoutId()).status()).isEqualTo("COMPLETED");
        verify(gateway,times(1)).capturedPayment(any());
        assertThat(stock()).isEqualTo(1);
    }

    @Test void invoiceFailureRollsBackOrderStockAndCartButKeepsReceiptOfPayment() {
        var session=start(PaymentGateway.RAZORPAY); long count=orders.count(); paid();
        doThrow(new IllegalStateException("invoice unavailable")).when(invoiceService).issue(any(),any());
        assertThat(checkouts.verify(session.checkoutId()).status()).isEqualTo("PAID_REVIEW");
        assertThat(orders.count()).isEqualTo(count); assertThat(stock()).isEqualTo(10);
        assertThat(carts.getMyCart().totalItems()).isEqualTo(3);
        doCallRealMethod().when(invoiceService).issue(any(),any());
        assertThat(checkouts.verify(session.checkoutId()).status()).isEqualTo("COMPLETED");
    }

    @Test void anotherUserCannotInspectOrReconcileCheckout() {
        var session=start(PaymentGateway.RAZORPAY); auth(user.getUserId()+100000, "USER");
        assertThatThrownBy(()->checkouts.get(session.checkoutId())).hasMessageContaining("does not belong");
        assertThatThrownBy(()->checkouts.verify(session.checkoutId())).hasMessageContaining("does not belong");
        verify(gateway,never()).capturedPayment(any());
    }

    @Test void oldUnpaidOrderEndpointCannotBypassPayment() {
        assertThatThrownBy(()->orderService.placeOrderFromItems(List.of(new com.astraval.ecommercebackend.modules.order.dto.PlaceOrderItemRequest(product.getProductId(),1))))
                .hasMessageContaining("Complete payment");
        assertThat(stock()).isEqualTo(10);
    }

    @Test void latePaymentOnClosedCheckoutDoesNotDuplicateAnotherCompletedPurchase() {
        var first=start(PaymentGateway.RAZORPAY);
        assertThat(checkouts.close(first.checkoutId()).status()).isEqualTo("CLOSED");
        assertThat(carts.getMyCart().totalItems()).isEqualTo(3);
        var second=start(PaymentGateway.RAZORPAY); paid();
        assertThat(checkouts.verify(second.checkoutId()).status()).isEqualTo("COMPLETED");
        var late=checkouts.verify(first.checkoutId());
        assertThat(late.status()).isEqualTo("PAID_REVIEW"); assertThat(stock()).isEqualTo(8);
    }

    @Test void capturedPaymentCanFulfillAfterTheOriginalHoldTimestamp() {
        var session = start(PaymentGateway.RAZORPAY);
        checkoutQueue.findByCheckoutId(session.checkoutId()).forEach(hold -> hold.setExpiresAt(java.time.LocalDateTime.now().minusMinutes(1)));
        checkoutQueue.flush();
        paid();

        assertThat(checkouts.verify(session.checkoutId()).status()).isEqualTo("COMPLETED");
        assertThat(stock()).isEqualTo(8);
    }

    @Test void expiredUnpaidCheckoutClosesButALateCapturedPaymentCanStillFulfill() {
        var session = start(PaymentGateway.RAZORPAY);
        checkouts.expireUnpaid(session.checkoutId());

        assertThat(checkouts.get(session.checkoutId()).status()).isEqualTo("CLOSED");
        assertThat(checkouts.pending()).noneMatch(item -> item.checkoutId().equals(session.checkoutId()));
        paid();
        assertThat(checkouts.verify(session.checkoutId()).status()).isEqualTo("COMPLETED");
        assertThat(stock()).isEqualTo(8);
    }

    @Test void concurrentVerificationCommitsExactlyOnce() throws Exception {
        var session=start(PaymentGateway.RAZORPAY); long count=orders.count(); paid();
        try (var executor=Executors.newFixedThreadPool(2)) {
            var gate=new CountDownLatch(1); var tasks=new ArrayList<Future<String>>();
            for(int i=0;i<2;i++) tasks.add(executor.submit(()->{
                auth(user.getUserId(), "USER");
                try { gate.await(); return checkouts.verify(session.checkoutId()).status(); }
                finally { SecurityContextHolder.clearContext(); }
            }));
            gate.countDown();
            for(var result:tasks) assertThat(result.get(30,TimeUnit.SECONDS)).isEqualTo("COMPLETED");
        }
        assertThat(orders.count()).isEqualTo(count+1); assertThat(stock()).isEqualTo(8);
    }

    private CartCheckoutResponse startDefault() { return start(PaymentGateway.RAZORPAY); }
    private CartCheckoutResponse start(PaymentGateway provider) { return carts.checkout(new CheckoutCartRequest(List.of(product.getProductId()),provider, null, ShippingMethod.ST_PROFESSIONAL_COURIER)); }
    private void paid() { when(gateway.capturedPayment(any())).thenReturn(Optional.of(new CheckoutGatewayClient.PaidPayment("pay_"+UUID.randomUUID(),BigDecimal.ONE,new BigDecimal("0.18")))); }
    private int stock() { return products.findById(product.getProductId()).orElseThrow().getStockQuantity(); }
    private static void auth(Long id,String role) {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(id.toString(),"unused",List.of(new SimpleGrantedAuthority("ROLE_"+role))));
    }
    private Address address(AddressType type,String line,String state,String zip) {
        var address=new Address(); address.setUser(user); address.setAddressType(type); address.setFullName("Customer");
        address.setLine1(line); address.setCity("City"); address.setState(state); address.setCountry("India"); address.setPostalCode(zip);
        return addresses.saveAndFlush(address);
    }
    private Product product(String name,int stock) {
        var p=new Product(); p.setName(name); p.setPrice(new BigDecimal("100")); p.setPurchaseCost(new BigDecimal("20"));
        p.setStockQuantity(stock); p.setGstPercentage(new BigDecimal("18")); p.setHsnCode("8542");
        p.setWeightKg(new BigDecimal("0.100")); return products.saveAndFlush(p);
    }
}
