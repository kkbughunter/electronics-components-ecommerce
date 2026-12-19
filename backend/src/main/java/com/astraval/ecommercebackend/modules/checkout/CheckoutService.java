package com.astraval.ecommercebackend.modules.checkout;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.astraval.ecommercebackend.common.exception.*;
import com.astraval.ecommercebackend.common.util.SecurityUtil;
import com.astraval.ecommercebackend.modules.cart.*;
import com.astraval.ecommercebackend.modules.cart.dto.CartCheckoutResponse;
import com.astraval.ecommercebackend.modules.cart.dto.CartCheckoutResponse.OrderReference;
import com.astraval.ecommercebackend.modules.coupon.CouponService;
import com.astraval.ecommercebackend.modules.order.*;
import com.astraval.ecommercebackend.modules.order.dto.PlaceOrderItemRequest;
import com.astraval.ecommercebackend.modules.payment.*;
import com.astraval.ecommercebackend.modules.product.ProductRepository;
import lombok.extern.slf4j.Slf4j;

@Service
@Slf4j
public class CheckoutService {
    private static final List<String> OPEN = List.of("PENDING", "PAID_REVIEW");
    private final CheckoutSessionRepository sessions;
    private final CheckoutQueueRepository checkoutQueue;
    private final ProductRepository products;
    private final CheckoutGatewayClient gateway;
    private final GatewaySettingsService settings;
    private final OrderService orders;
    private final OrderRepository orderRepository;
    private final CartRepository carts;
    private final PaymentTransactionRepository payments;
    private final PaymentStatusTrackingRepository tracking;
    private final SecurityUtil security;
    private final ObjectMapper json;
    private final CouponService coupons;
    private final TransactionTemplate transaction;

    public CheckoutService(CheckoutSessionRepository sessions, CheckoutQueueRepository checkoutQueue, ProductRepository products, CheckoutGatewayClient gateway,
            GatewaySettingsService settings, OrderService orders, OrderRepository orderRepository, CartRepository carts,
            PaymentTransactionRepository payments, PaymentStatusTrackingRepository tracking, SecurityUtil security,
            ObjectMapper json, PlatformTransactionManager manager, CouponService coupons) {
        this.sessions=sessions; this.checkoutQueue=checkoutQueue; this.products=products; this.gateway=gateway; this.settings=settings; this.orders=orders;
        this.orderRepository=orderRepository; this.carts=carts; this.payments=payments; this.tracking=tracking;
        this.security=security; this.json=json; this.coupons=coupons;
        transaction = new TransactionTemplate(manager);
        transaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    /** The caller holds the cart lock, serializing repeated checkout clicks. */
    @Transactional
    public CartCheckoutResponse start(Cart cart, List<CartItem> selected, PaymentGateway provider) {
        return start(cart, selected, provider, null);
    }

    @Transactional
    public CartCheckoutResponse start(Cart cart, List<CartItem> selected, PaymentGateway provider, String couponCode) {
        return start(cart, selected, provider, couponCode, null);
    }

    @Transactional
    public CartCheckoutResponse start(Cart cart, List<CartItem> selected, PaymentGateway provider, String couponCode,
            ShippingMethod shippingMethod) {
        Long userId = actor();
        if (cart.getUser() == null || !userId.equals(cart.getUser().getUserId())) throw new UnauthorizedException("This cart does not belong to you");
        // An existing payment can still succeed after a closed browser window. Reuse it, including across gateways.
        for (var prior : sessions.findByUserIdAndStatusInOrderByCreatedAtDesc(userId, OPEN)) {
            if ("PENDING".equals(prior.getStatus()) && checkoutQueue.findByCheckoutId(prior.getId()).stream()
                    .noneMatch(hold -> hold.getStatus() == CheckoutQueueStatus.RESERVED && hold.getExpiresAt().isAfter(LocalDateTime.now())))
                continue;
            var old = snapshot(prior);
            boolean overlap = old.getItems().stream().anyMatch(line -> selected.stream()
                    .anyMatch(item -> Objects.equals(line.cartItemId(), item.getCartItemId())));
            if (!overlap) continue;
            if (old.getItems().size() == selected.size() && old.getItems().stream().allMatch(line -> selected.stream()
                    .anyMatch(item -> Objects.equals(line.cartItemId(), item.getCartItemId()) && line.quantity() == item.getQuantity()))) {
                String requestedCoupon = couponCode == null || couponCode.isBlank() ? null : couponCode.trim().toUpperCase(Locale.ROOT);
                if (prior.getGateway() == provider && Objects.equals(old.getCouponCode(), requestedCoupon)
                        && Objects.equals(old.getShippingMethod(), shippingMethod)) return view(prior);
                throw new BadRequestException("A pending checkout exists for these items with a different payment gateway, coupon or shipping method. Resume or close it before starting another checkout.");
            }
            throw new BadRequestException("An existing payment session includes these items. Resume or check that payment from your cart before starting another checkout.");
        }
        settings.requireAvailable(provider);
        CheckoutSnapshot quote;
        try {
            quote = orders.prepareCheckout(userId, selected.stream()
                    .map(item -> new PlaceOrderItemRequest(item.getProduct().getProductId(), item.getQuantity())).toList());
        } catch (BadRequestException ex) {
            if (ex.getMessage() != null && ex.getMessage().startsWith("Insufficient stock for product:"))
                throw new ConflictException("Item is currently reserved by another customer");
            throw ex;
        }
        quote.setItems(quote.getItems().stream().map(line -> new CheckoutSnapshot.Item(line.productId(),
                selected.stream().filter(item -> item.getProduct().getProductId().equals(line.productId())).findFirst().orElseThrow().getCartItemId(),
                line.productName(), line.quantity(), line.unitPrice(), line.lineTotal(), line.purchaseCostAtSale())).toList());
        quote.setShippingMethod(shippingMethod);
        var session = new CheckoutSession();
        session.setId(UUID.randomUUID().toString()); session.setUserId(userId); session.setCartId(cart.getCartId());
        Instant reservationExpiry = Instant.now().plusSeconds(12 * 60);
        if (couponCode != null && !couponCode.isBlank()) {
            var application = coupons.reserve(couponCode, userId, quote.getSubtotalAmount(), quote.getShippingFee(),
                    session.getId(), reservationExpiry, Instant.now());
            applyCoupon(quote, application);
        }
        if (quote.getTotalAmount().compareTo(BigDecimal.ONE) < 0) throw new BadRequestException("Payment amount must be at least INR 1");
        var paymentFee = settings.feeBreakdown(provider, quote.getTotalAmount());
        session.setGateway(provider); session.setBaseAmount(quote.getTotalAmount());
        session.setPaymentFeePercentage(paymentFee.providerRate()); session.setPaymentFeeAmount(paymentFee.providerFee());
        session.setPaymentFeeGstPercentage(paymentFee.feeGstRate()); session.setPaymentFeeGstAmount(paymentFee.providerFeeGst());
        session.setFeeBreakdownVersion("PROVIDER_FEE_GST_V1");
        session.setAmount(quote.getTotalAmount().add(paymentFee.totalCharge()).setScale(2, java.math.RoundingMode.HALF_UP));
        session.setCurrency(quote.getCurrency());
        try { session.setSnapshot(json.writeValueAsString(quote)); }
        catch (Exception ex) { throw new IllegalStateException("Unable to save checkout quote", ex); }
        var payment = gateway.create(session, quote.getContactPhone());
        session.setGatewayOrderId(payment.gatewayOrderId()); session.setPaymentSessionId(payment.paymentSessionId());
        sessions.save(session);
        reserveStock(session, quote, LocalDateTime.ofInstant(reservationExpiry, ZoneId.systemDefault()));
        return view(session);
    }

    // OrderService.prepareCheckout acquires pricing/configuration locks. Keep this transaction
    // read-write even though the quote itself does not persist a checkout session.
    @Transactional
    public CheckoutQuoteResponse quote(List<PlaceOrderItemRequest> items, PaymentGateway provider) {
        return quote(items, provider, null);
    }

    @Transactional
    public CheckoutQuoteResponse quote(List<PlaceOrderItemRequest> items, PaymentGateway provider, String couponCode) {
        settings.requireAvailable(provider);
        Long userId = actor();
        CheckoutSnapshot quote = orders.prepareCheckout(userId, items);
        applyCoupon(quote, couponCode, userId);
        var fee = settings.feeBreakdown(provider, quote.getTotalAmount());
        BigDecimal payable = quote.getTotalAmount().add(fee.totalCharge()).setScale(2, java.math.RoundingMode.HALF_UP);
        int totalItems = quote.getItems().stream().mapToInt(CheckoutSnapshot.Item::quantity).sum();
        return new CheckoutQuoteResponse(provider, totalItems, quote.getSubtotalAmount(), quote.getShippingFee(),
                quote.getTaxAmount(), quote.getDiscountAmount(), quote.getTotalAmount(), fee.providerRate(),
                fee.providerFee(), fee.feeGstRate(), fee.providerFeeGst(), payable,
                quote.getCurrency(), quote.getCouponId(), quote.getCouponCode(), quote.getOriginalShippingFee(),
                quote.getDiscountAmount());
    }

    private void applyCoupon(CheckoutSnapshot quote, String couponCode, Long userId) {
        if (couponCode == null || couponCode.isBlank()) return;
        var application = coupons.validateForQuote(couponCode, userId, quote.getSubtotalAmount(),
                quote.getShippingFee(), java.time.Instant.now());
        applyCoupon(quote, application);
    }

    private void applyCoupon(CheckoutSnapshot quote, CouponService.CouponApplication application) {
        quote.setCouponId(application.couponId()); quote.setCouponCode(application.code());
        quote.setOriginalShippingFee(application.originalDeliveryFee());
        quote.setDiscountAmount(application.discountAmount());
        quote.setCouponActiveFrom(application.activeFrom()); quote.setCouponActiveUntil(application.activeUntil());
        quote.setCouponMinimumSubtotal(application.minimumSubtotal());
        quote.setCouponGlobalUsageLimit(application.globalUsageLimit());
        quote.setCouponPerCustomerUsageLimit(application.perCustomerUsageLimit());
        quote.setTotalAmount(quote.getTotalAmount().subtract(application.discountAmount())
                .setScale(2, java.math.RoundingMode.HALF_UP));
    }

    private void reserveStock(CheckoutSession session, CheckoutSnapshot quote, LocalDateTime expiresAt) {
        var now = LocalDateTime.now();
        for (var line : quote.getItems()) {
            Long reserved = checkoutQueue.activeQuantity(line.productId(), CheckoutQueueStatus.RESERVED, now);
            var product = products.findForStockUpdate(line.productId())
                    .orElseThrow(() -> new ResourceNotFoundException("Product not found"));
            int physical = product.getStockQuantity() == null ? 0 : product.getStockQuantity();
            if (physical - (reserved == null ? 0 : reserved) < line.quantity())
                throw new ConflictException("Item is currently reserved by another customer");
            var hold = new CheckoutQueueEntry();
            hold.setItem(product); hold.setUserId(session.getUserId()); hold.setCheckoutId(session.getId());
            hold.setQuantity(line.quantity()); hold.setStatus(CheckoutQueueStatus.RESERVED); hold.setExpiresAt(expiresAt);
            checkoutQueue.save(hold);
        }
    }

    @Transactional(readOnly = true)
    public List<CartCheckoutResponse> pending() {
        return sessions.findByUserIdAndStatusInOrderByCreatedAtDesc(actor(), OPEN).stream().map(this::view).toList();
    }

    @Transactional(readOnly = true)
    public CartCheckoutResponse get(String id) {
        var session = load(id); authorize(session); return view(session);
    }

    public CartCheckoutResponse verify(String id) {
        // Authentication is checked before any provider request or fulfillment attempt.
        transaction.executeWithoutResult(tx -> authorize(load(id)));
        return reconcile(id);
    }

    private CartCheckoutResponse reconcile(String id) {
        // Persist confirmed payment before fulfillment. A later stock/invoice failure cannot erase receipt of money.
        transaction.executeWithoutResult(tx -> {
            var session = locked(id);
            if (!List.of("PENDING", "CLOSED").contains(session.getStatus())) return;
            gateway.capturedPayment(session).ifPresent(payment -> {
                session.setGatewayPaymentId(payment.id()); session.setGatewayFee(payment.fee()); session.setGatewayFeeGst(payment.feeGst());
                session.setPaidAt(LocalDateTime.now()); session.setStatus("PAID_REVIEW");
                session.setReviewReason("Payment received; fulfillment pending");
            });
        });
        try {
            return transaction.execute(tx -> finalizePayment(locked(id)));
        } catch (RuntimeException ex) {
            log.error("Paid checkout {} could not be fulfilled; requires review", id, ex);
            return transaction.execute(tx -> {
                var session = locked(id);
                if ("PAID_REVIEW".equals(session.getStatus())) {
                    String reason = ex.getMessage() == null ? "Fulfillment failed; check server logs" : ex.getMessage();
                    session.setReviewReason(reason.substring(0, Math.min(1000, reason.length())));
                }
                return view(session);
            });
        }
    }

    /** Scheduled expiry reconciliation; never authorizes against an interactive user. */
    public CartCheckoutResponse reconcileForExpiry(String id) { return reconcile(id); }

    public void expireUnpaid(String id) {
        transaction.executeWithoutResult(tx -> {
            var session = locked(id);
            if (!List.of("PENDING", "CLOSED").contains(session.getStatus())) return;
            session.setStatus("CLOSED");
            checkoutQueue.lockByCheckoutId(id).forEach(hold -> {
                if (hold.getStatus() == CheckoutQueueStatus.RESERVED) hold.setStatus(CheckoutQueueStatus.EXPIRED);
            });
            coupons.release(id, Instant.now());
        });
    }

    private CartCheckoutResponse finalizePayment(CheckoutSession session) {
        if (!"PAID_REVIEW".equals(session.getStatus())) return view(session);
        var holds = checkoutQueue.lockByCheckoutId(session.getId());
        if (holds.isEmpty() || holds.stream().anyMatch(hold -> !List.of(CheckoutQueueStatus.RESERVED, CheckoutQueueStatus.EXPIRED).contains(hold.getStatus())))
            throw new BadRequestException("Payment was received but its inventory reservation is unavailable; refund review is required");
        var cart = carts.findForUpdate(session.getUserId()).orElse(null);
        var quote = snapshot(session);
        // A closed browser/session can pay late. Do not fulfill the same cart rows twice.
        for (var completed : sessions.findByUserIdAndStatusInOrderByCreatedAtDesc(session.getUserId(), List.of("COMPLETED"))) {
            if (!Objects.equals(completed.getCartId(), session.getCartId()) || completed.getPaidAt().isBefore(session.getCreatedAt())) continue;
            if (snapshot(completed).getItems().stream().anyMatch(old -> quote.getItems().stream()
                    .anyMatch(line -> Objects.equals(old.cartItemId(), line.cartItemId()))))
                throw new BadRequestException("Another completed checkout already purchased these cart items. Review this payment for a refund.");
        }
        var order = orders.finalizePaidCheckout(session.getUserId(), quote, session.getId());
        if (quote.getCouponCode() != null)
            coupons.redeem(session.getId(), order.orderId(),
                    session.getPaidAt() == null ? Instant.now() : session.getPaidAt().atZone(ZoneId.systemDefault()).toInstant());
        holds.forEach(hold -> hold.setStatus(CheckoutQueueStatus.COMPLETED));
        var payment = new PaymentTransaction();
        payment.setOrder(orderRepository.getReferenceById(order.orderId())); payment.setUserId(session.getUserId());
        payment.setGateway(session.getGateway()); payment.setProvider(session.getGateway().name());
        payment.setGatewayOrderId(session.getGatewayOrderId()); payment.setGatewayPaymentId(session.getGatewayPaymentId());
        if (session.getGateway() == PaymentGateway.RAZORPAY) {
            payment.setRazorpayOrderId(session.getGatewayOrderId()); payment.setRazorpayPaymentId(session.getGatewayPaymentId());
        }
        payment.setStatus(PaymentTransactionStatus.SUCCESS); payment.setAmount(session.getAmount()); payment.setCurrency(session.getCurrency());
        payment.setGatewayFee(session.getGatewayFee()); payment.setGatewayFeeGst(session.getGatewayFeeGst());
        payment.setReceipt(session.getId()); payment.setCreatedBy(session.getUserId()); payments.save(payment);
        var event = new PaymentStatusTracking();
        event.setPaymentTransaction(payment); event.setNewStatus(PaymentTransactionStatus.PAID);
        event.setEventSource(PaymentEventSource.SYSTEM); event.setEventType(PaymentEventType.PAYMENT_VERIFIED);
        event.setProviderEventId(session.getGatewayPaymentId()); event.setNote("Provider-confirmed payment; checkout finalized"); tracking.save(event);
        // Remove only purchased quantities from the original cart rows. Preserve added or replaced items.
        if (cart != null && cart.getCartId().equals(session.getCartId())) {
            for (var line : quote.getItems()) {
                var iterator = cart.getItems().iterator();
                while (iterator.hasNext()) {
                    var item = iterator.next();
                    if (!Objects.equals(item.getCartItemId(), line.cartItemId())) continue;
                    if (item.getQuantity() <= line.quantity()) iterator.remove();
                    else item.setQuantity(item.getQuantity() - line.quantity());
                }
            }
            cart.setModifiedBy(session.getUserId());
        }
        session.setOrderId(order.orderId()); session.setStatus("COMPLETED"); session.setReviewReason(null);
        return view(session);
    }

    /** Called only after signature validation, then rechecks payment with the provider. */
    public boolean razorpayWebhook(String signature, String body) {
        gateway.verifyRazorpayWebhook(signature, body);
        var payload = parse(body);
        String event = payload.path("event").asText();
        if (!Set.of("payment.captured", "order.paid", "payment.authorized", "payment.failed").contains(event)) return false;
        String id = payload.path("payload").path("payment").path("entity").path("order_id").asText();
        if (id.isBlank()) id = payload.path("payload").path("order").path("entity").path("id").asText();
        return webhook(PaymentGateway.RAZORPAY, id);
    }
    public boolean cashfreeWebhook(String signature, String timestamp, String body) {
        gateway.verifyCashfreeWebhook(signature, timestamp, body);
        var payload = parse(body);
        if (!payload.path("type").asText().startsWith("PAYMENT_")) return false;
        return webhook(PaymentGateway.CASHFREE, payload.path("data").path("order").path("order_id").asText());
    }
    private boolean webhook(PaymentGateway provider, String gatewayOrderId) {
        var session = sessions.findByGatewayAndGatewayOrderId(provider, gatewayOrderId);
        if (session.isEmpty()) return false; // Existing orders continue through the legacy payment handler.
        reconcile(session.get().getId());
        return true;
    }

    public record Review(String checkoutId, Long userId, PaymentGateway gateway, BigDecimal amount,
            String currency, LocalDateTime paidAt, String reason) {}
    @Transactional(readOnly = true)
    public List<Review> reviews() {
        ensureAdmin();
        return sessions.findTop100ByStatusOrderByCreatedAtAsc("PAID_REVIEW").stream()
                .map(s -> new Review(s.getId(), s.getUserId(), s.getGateway(), s.getAmount(), s.getCurrency(), s.getPaidAt(), s.getReviewReason())).toList();
    }
    public CartCheckoutResponse retry(String id) {
        ensureAdmin();
        transaction.executeWithoutResult(tx -> {
            if (!"PAID_REVIEW".equals(load(id).getStatus())) throw new BadRequestException("Only paid checkouts awaiting fulfillment can be retried");
        });
        return reconcile(id);
    }

    public CartCheckoutResponse close(String id) {
        var checked = verify(id);
        if (!"PENDING".equals(checked.status())) return checked;
        return transaction.execute(tx -> {
            var session = locked(id); authorize(session);
            if ("PENDING".equals(session.getStatus())) session.setStatus("CLOSED");
            coupons.release(id, Instant.now());
            checkoutQueue.lockByCheckoutId(id).forEach(hold -> {
                if (hold.getStatus() == CheckoutQueueStatus.RESERVED) hold.setStatus(CheckoutQueueStatus.CANCELLED);
            });
            return view(session);
        });
    }

    private CartCheckoutResponse view(CheckoutSession session) {
        var payment = new LinkedHashMap<String,Object>();
        payment.put("gateway", session.getGateway()); payment.put("status", session.getStatus());
        payment.put("currency", session.getCurrency()); payment.put("amountInSubunits", CheckoutGatewayClient.subunits(session.getAmount()));
        LocalDateTime reservationExpiry = checkoutQueue.findByCheckoutId(session.getId()).stream()
                .map(CheckoutQueueEntry::getExpiresAt).min(LocalDateTime::compareTo).orElse(null);
        if (reservationExpiry != null) payment.put("reservationExpiresAt", reservationExpiry);
        if ("PENDING".equals(session.getStatus())) {
            if (session.getGateway() == PaymentGateway.CASHFREE) {
                payment.put("paymentSessionId", session.getPaymentSessionId()); payment.put("mode", gateway.cashfreeMode());
            } else {
                payment.put("razorpayOrderId", session.getGatewayOrderId()); payment.put("razorpayKeyId", gateway.keyId());
            }
        }
        OrderReference order = session.getOrderId() == null ? null : orderRepository.findById(session.getOrderId())
                .map(value -> new OrderReference(value.getOrderId(), value.getOrderNumber())).orElse(null);
        String message = "COMPLETED".equals(session.getStatus()) ? "Payment completed and order placed."
                : "PAID_REVIEW".equals(session.getStatus()) ? "Payment received. Your order needs fulfillment review. Please do not pay again; contact support with checkout " + session.getId() + "."
                : "CLOSED".equals(session.getStatus()) ? "Checkout closed. Your cart has been kept. Any payment still processing will be reconciled."
                : "Payment is not complete. Your cart has been kept.";
        BigDecimal baseAmount = session.getBaseAmount() != null ? session.getBaseAmount() : session.getAmount();
        BigDecimal feePercentage = session.getPaymentFeePercentage() != null ? session.getPaymentFeePercentage() : BigDecimal.ZERO;
        BigDecimal feeAmount = session.getPaymentFeeAmount() != null ? session.getPaymentFeeAmount() : BigDecimal.ZERO;
        BigDecimal feeGstPercentage = session.getPaymentFeeGstPercentage() != null ? session.getPaymentFeeGstPercentage() : BigDecimal.ZERO;
        BigDecimal feeGstAmount = session.getPaymentFeeGstAmount() != null ? session.getPaymentFeeGstAmount() : BigDecimal.ZERO;
        String feeVersion = session.getFeeBreakdownVersion() != null ? session.getFeeBreakdownVersion() : "LEGACY_COMBINED";
        return new CartCheckoutResponse(session.getId(), session.getStatus(), order, payment, session.getAmount(),
                baseAmount, feePercentage, feeAmount, feeGstPercentage, feeGstAmount, feeVersion,
                session.getCurrency(), message, session.getId(), reservationExpiry);
    }
    private CheckoutSnapshot snapshot(CheckoutSession session) {
        try { return json.readValue(session.getSnapshot(), CheckoutSnapshot.class); }
        catch (Exception ex) { throw new IllegalStateException("Unable to read checkout quote", ex); }
    }
    private com.fasterxml.jackson.databind.JsonNode parse(String body) {
        try { return json.readTree(body); }
        catch (Exception ex) { throw new BadRequestException("Invalid webhook payload"); }
    }
    private CheckoutSession load(String id) { return sessions.findById(id).orElseThrow(() -> new ResourceNotFoundException("Checkout not found")); }
    private CheckoutSession locked(String id) { return sessions.lockById(id).orElseThrow(() -> new ResourceNotFoundException("Checkout not found")); }
    private void authorize(CheckoutSession session) { if (!session.getUserId().equals(actor())) throw new UnauthorizedException("This checkout does not belong to you"); }
    private Long actor() {
        try { return Long.valueOf(security.getCurrentSub()); }
        catch (Exception ex) { throw new UnauthorizedException("Please sign in to continue"); }
    }
    private void ensureAdmin() {
        if (!security.hasRole("ADMIN") && !security.hasRole("SUPER_ADMIN")) throw new UnauthorizedException("Administrator access required");
    }
}
