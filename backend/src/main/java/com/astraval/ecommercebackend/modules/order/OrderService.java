package com.astraval.ecommercebackend.modules.order;
import com.astraval.ecommercebackend.modules.backoffice.billing.InvoiceService;
import com.astraval.ecommercebackend.modules.backoffice.billing.TaxService;
import com.astraval.ecommercebackend.modules.backoffice.company.CompanyService;
import com.astraval.ecommercebackend.modules.backoffice.company.DeliveryPricingService;
import com.astraval.ecommercebackend.modules.backoffice.company.States;
import com.astraval.ecommercebackend.modules.backoffice.inventory.InventoryService;

import java.math.BigDecimal;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.annotation.Transactional;

import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.common.exception.ResourceNotFoundException;
import com.astraval.ecommercebackend.common.exception.UnauthorizedException;
import com.astraval.ecommercebackend.common.util.SecurityUtil;
import com.astraval.ecommercebackend.modules.address.Address;
import com.astraval.ecommercebackend.modules.address.AddressRepository;
import com.astraval.ecommercebackend.modules.address.dto.AddressResponse;
import com.astraval.ecommercebackend.modules.customer.Customer;
import com.astraval.ecommercebackend.modules.customer.CustomerRepository;
import com.astraval.ecommercebackend.modules.order.dto.CancelOrderRequest;
import com.astraval.ecommercebackend.modules.order.dto.OrderDetailResponse;
import com.astraval.ecommercebackend.modules.order.dto.OrderItemResponse;
import com.astraval.ecommercebackend.modules.order.dto.OrderPageResponse;
import com.astraval.ecommercebackend.modules.order.dto.OrderSummaryResponse;
import com.astraval.ecommercebackend.modules.order.dto.OrderTrackingResponse;
import com.astraval.ecommercebackend.modules.order.dto.PlaceOrderItemRequest;
import com.astraval.ecommercebackend.modules.order.dto.PlaceOrderRequest;
import com.astraval.ecommercebackend.modules.order.dto.UpdateOrderStatusRequest;
import com.astraval.ecommercebackend.modules.product.Product;
import com.astraval.ecommercebackend.modules.product.ProductRepository;
import com.astraval.ecommercebackend.modules.user.User;
import com.astraval.ecommercebackend.modules.user.UserRepository;

@Service
public class OrderService {

    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
    private static final BigDecimal DISCOUNT_AMOUNT = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
    private static final int MAX_ADMIN_PAGE_SIZE = 100;
    private static final Map<OrderStatus, Set<OrderStatus>> VALID_STATUS_TRANSITIONS = Map.ofEntries(
            Map.entry(OrderStatus.PLACED, EnumSet.of(OrderStatus.CONFIRMED, OrderStatus.CANCELLED)),
            Map.entry(OrderStatus.CONFIRMED, EnumSet.of(OrderStatus.PACKED, OrderStatus.CANCELLED)),
            Map.entry(OrderStatus.PACKED, EnumSet.of(OrderStatus.SHIPPED, OrderStatus.CANCELLED)),
            Map.entry(OrderStatus.SHIPPED, EnumSet.of(OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED, OrderStatus.RETURN_REQUESTED, OrderStatus.RETURNED, OrderStatus.REFUND_IN_PROCESS)),
            Map.entry(OrderStatus.OUT_FOR_DELIVERY, EnumSet.of(OrderStatus.DELIVERED, OrderStatus.RETURN_REQUESTED, OrderStatus.RETURNED, OrderStatus.REFUND_IN_PROCESS)),
            Map.entry(OrderStatus.DELIVERED, EnumSet.of(OrderStatus.RETURN_REQUESTED, OrderStatus.RETURNED, OrderStatus.REFUND_IN_PROCESS)),
            Map.entry(OrderStatus.RETURN_REQUESTED, EnumSet.of(OrderStatus.RETURNED, OrderStatus.REFUND_IN_PROCESS)),
            Map.entry(OrderStatus.RETURNED, EnumSet.of(OrderStatus.REFUND_IN_PROCESS, OrderStatus.REFUNDED)),
            Map.entry(OrderStatus.CANCELLED, EnumSet.of(OrderStatus.REFUND_IN_PROCESS)),
            Map.entry(OrderStatus.REFUND_IN_PROCESS, EnumSet.of(OrderStatus.REFUNDED, OrderStatus.RETURNED)),
            Map.entry(OrderStatus.REFUNDED, EnumSet.of(OrderStatus.RETURNED)));

    private final OrderRepository orderRepository;
    private final OrderTrackingEventRepository orderTrackingEventRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final CustomerRepository customerRepository;
    private final AddressRepository addressRepository;
    private final SecurityUtil securityUtil;
    private final ApplicationEventPublisher events;
    private final InventoryService inventory;
    private final CompanyService company;
    private final TaxService taxes;
    private final InvoiceService invoices;
    private final ObjectMapper json;
    private final DeliveryPricingService deliveryPricing;
    private final com.astraval.ecommercebackend.modules.payment.PaymentTransactionRepository paymentTransactions;

    @Autowired public OrderService(
            OrderRepository orderRepository,
            OrderTrackingEventRepository orderTrackingEventRepository,
            ProductRepository productRepository,
            UserRepository userRepository,
            CustomerRepository customerRepository,
            AddressRepository addressRepository,
            SecurityUtil securityUtil,
            ApplicationEventPublisher events, InventoryService inventory, CompanyService company,
            TaxService taxes, InvoiceService invoices, ObjectMapper json, DeliveryPricingService deliveryPricing,
            com.astraval.ecommercebackend.modules.payment.PaymentTransactionRepository paymentTransactions) {
        this.paymentTransactions = paymentTransactions;
        this.orderRepository = orderRepository;
        this.orderTrackingEventRepository = orderTrackingEventRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.customerRepository = customerRepository;
        this.addressRepository = addressRepository;
        this.securityUtil = securityUtil;
        this.events = events;
        this.inventory=inventory; this.company=company; this.taxes=taxes; this.invoices=invoices; this.json=json;this.deliveryPricing=deliveryPricing;
    }

    /** Kept for focused unit tests that construct the service directly. */
    OrderService(OrderRepository orderRepository,OrderTrackingEventRepository tracking,ProductRepository products,UserRepository users,
            CustomerRepository customers,AddressRepository addresses,SecurityUtil security,ApplicationEventPublisher events,
            InventoryService inventory,CompanyService company,TaxService taxes,InvoiceService invoices,ObjectMapper json) {
        this(orderRepository,tracking,products,users,customers,addresses,security,events,inventory,company,taxes,invoices,json,null,null);
    }

    @Transactional
    public OrderDetailResponse placeOrder(PlaceOrderRequest request) {
        throw new BadRequestException("Complete payment through cart checkout before placing an order");
    }

    @Transactional
    public OrderDetailResponse placeOrderFromItems(List<PlaceOrderItemRequest> itemRequests) {
        throw new BadRequestException("Complete payment through cart checkout before placing an order");
    }

    private static void requireIndianState(String state, String addressLabel) {
        if (com.astraval.ecommercebackend.modules.backoffice.company.States.code(state) == null) {
            throw new BadRequestException("Please update your " + addressLabel
                    + " address in My Account and choose a valid state of India before checking out");
        }
    }

    /** Build a quote without writing any order, invoice, stock movement or notification. */
    @Transactional
    public com.astraval.ecommercebackend.modules.checkout.CheckoutSnapshot prepareCheckout(
            Long actorUserId, List<PlaceOrderItemRequest> itemRequests) {
        if (itemRequests == null || itemRequests.isEmpty()) {
            throw new BadRequestException("At least one order item is required");
        }

        User user = userRepository.findByUserIdAndIsActiveTrue(actorUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Long shippingAddressId = user.getDefaultShippingAddressId();
        Long billingAddressId = user.getDefaultBillingAddressId();
        String phoneNumber = trimToNull(user.getPhoneNumber());

        if (shippingAddressId == null || billingAddressId == null) {
            throw new BadRequestException("Please set default shipping and billing addresses in your profile before placing an order");
        }
        if (phoneNumber == null) {
            throw new BadRequestException("Please set a phone number in your profile before placing an order");
        }

        var shipping = addressRepository.findByAddressIdAndUserUserIdAndIsActiveTrue(shippingAddressId, actorUserId)
                .orElseThrow(() -> new BadRequestException("Default shipping address not found or inactive"));
        var defaultBilling = addressRepository.findByAddressIdAndUserUserIdAndIsActiveTrue(billingAddressId, actorUserId)
                .orElseThrow(() -> new BadRequestException("Default billing address not found or inactive"));
        // Old addresses were typed freely: the customer must pick a real state of India before any order.
        requireIndianState(shipping.getState(), "shipping");
        requireIndianState(defaultBilling.getState(), "billing");

        Order order = new Order();
        order.setOrderNumber(generateTemporaryOrderNumber());
        order.setUser(user);
        order.setStatus(OrderStatus.PLACED);
        order.setPaymentStatus(PaymentStatus.PENDING);
        order.setShippingAddressId(shippingAddressId);
        order.setBillingAddressId(billingAddressId);
        order.setContactPhone(phoneNumber);
        order.setCurrency("INR");
        order.setCreatedBy(actorUserId);
        order.setModifiedBy(actorUserId);

        if (itemRequests.stream().anyMatch(item -> item == null || item.productId() == null || item.quantity() == null || item.quantity()<1))
            throw new BadRequestException("Each order item requires a valid product and quantity");
        var settings=company.lock();
        var lockedProducts=inventory.lock(itemRequests.stream().map(PlaceOrderItemRequest::productId).toList());
        if(lockedProducts.size()!=itemRequests.size()) throw new BadRequestException("Duplicate products in order");
        List<OrderItem> orderItems = new ArrayList<>();
        BigDecimal subtotal = ZERO;
        BigDecimal totalTax = ZERO;
        BigDecimal totalWeightKg = BigDecimal.ZERO;
        int totalItems = 0;
        for (PlaceOrderItemRequest itemRequest : itemRequests) {
            if (itemRequest == null || itemRequest.productId() == null || itemRequest.quantity() == null
                    || itemRequest.quantity() < 1) {
                throw new BadRequestException("Each order item must include valid product id and quantity");
            }

            Product product = lockedProducts.get(itemRequest.productId());

            if (!Boolean.TRUE.equals(product.getIsActive())) {
                throw new BadRequestException("Inactive product cannot be ordered: " + product.getProductId());
            }

            int availableStock = product.getStockQuantity() != null ? product.getStockQuantity() : 0;
            if (itemRequest.quantity() > availableStock) {
                throw new BadRequestException("Insufficient stock for product: " + product.getProductId());
            }



            BigDecimal unitPrice = product.getPrice().setScale(2, RoundingMode.HALF_UP);
            BigDecimal lineTotal = unitPrice.multiply(BigDecimal.valueOf(itemRequest.quantity()))
                    .setScale(2, RoundingMode.HALF_UP);
            subtotal = subtotal.add(lineTotal).setScale(2, RoundingMode.HALF_UP);

            BigDecimal gstPercentage = product.getGstPercentage() != null ? product.getGstPercentage() : ZERO;
            BigDecimal itemTax = lineTotal.multiply(gstPercentage).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
            totalTax = totalTax.add(itemTax).setScale(2, RoundingMode.HALF_UP);
            BigDecimal itemWeightKg = safeWeightKg(product).multiply(BigDecimal.valueOf(itemRequest.quantity()));
            totalWeightKg = totalWeightKg.add(itemWeightKg);
            totalItems += itemRequest.quantity();

            OrderItem orderItem = new OrderItem();
            orderItem.setOrder(order);
            orderItem.setProduct(product);
            orderItem.setPurchaseCostAtSale(company.valuationCost(product));
            orderItem.setProductName(product.getName());
            orderItem.setUnitPrice(unitPrice);
            orderItem.setQuantity(itemRequest.quantity());
            orderItem.setLineTotal(lineTotal);
            orderItems.add(orderItem);
        }

        BigDecimal shippingFee = deliveryPricing.calculate(shipping.getState(),totalWeightKg,totalItems);
        BigDecimal totalAmount = subtotal.add(shippingFee).add(totalTax).subtract(DISCOUNT_AMOUNT)
                .setScale(2, RoundingMode.HALF_UP);

        var buyer = customerRepository.findByUserUserId(actorUserId).orElse(null);
        var quote = taxes.calculate(orderItems.stream().map(item -> new TaxService.Input(item.getProduct().getProductId(),item.getProductName(),
            item.getProduct().getHsnCode(),item.getProduct().getBaseUnit(),item.getQuantity(),item.getUnitPrice(),item.getUnitPrice(),
            settings.isGstRegistered()?item.getProduct().getGstPercentage():BigDecimal.ZERO,company.cost(item.getProduct()))).toList(),DISCOUNT_AMOUNT,settings.getStateCode(),shipping.getState());
        subtotal=quote.subtotal(); totalTax=quote.tax(); totalAmount=quote.total().add(shippingFee);
        var billing = addressRepository.findByAddressIdAndUserUserIdAndIsActiveTrue(billingAddressId,actorUserId).orElseThrow();
        order.setBuyerName(billing.getFullName()); order.setBuyerEmail(user.getEmail());
        order.setBuyerAddress(java.util.stream.Stream.of(billing.getLine1(),billing.getLine2(),billing.getCity(),billing.getState(),billing.getPostalCode()).filter(java.util.Objects::nonNull).collect(java.util.stream.Collectors.joining(", ")));
        order.setDeliveryAddressSnapshot(java.util.stream.Stream.of(shipping.getLine1(),shipping.getLine2(),shipping.getCity(),shipping.getState(),shipping.getPostalCode()).filter(java.util.Objects::nonNull).collect(java.util.stream.Collectors.joining(", ")));
        order.setPlaceOfSupply(States.code(shipping.getState())); order.setBuyerGstin(buyer==null?null:buyer.getGstin());
        order.setCustomerId(buyer==null?null:buyer.getCustomerId());order.setStockCommitted(false);
        try {order.setTaxSnapshot(json.writeValueAsString(quote));}catch(Exception ex){throw new IllegalStateException(ex);}
        order.setSubtotalAmount(subtotal);
        order.setShippingFee(shippingFee);
        order.setTaxAmount(totalTax);
        order.setDiscountAmount(DISCOUNT_AMOUNT);
        order.setTotalAmount(totalAmount);
        order.setItems(orderItems);

        invoices.validate(order, quote);
        return com.astraval.ecommercebackend.modules.checkout.CheckoutSnapshot.from(order);
    }

    /** Only called by checkout finalization after the provider payment has been recorded. */
    @Transactional
    public OrderDetailResponse finalizePaidCheckout(Long actorUserId,
            com.astraval.ecommercebackend.modules.checkout.CheckoutSnapshot snapshot, String checkoutId) {
        company.lock(); // Keep the same company -> product lock order as backoffice sales.
        var locked = inventory.lock(snapshot.getItems().stream().map(item -> item.productId()).toList());
        // Check every line before making any changes; a paid checkout may need fulfillment review.
        for (var item : snapshot.getItems()) {
            var product = locked.get(item.productId());
            if (!Boolean.TRUE.equals(product.getIsActive()) || product.getStockQuantity() == null
                    || product.getStockQuantity() < item.quantity()) {
                throw new BadRequestException("Insufficient stock for paid checkout product: " + item.productId());
            }
        }
        var order = new Order();
        org.springframework.beans.BeanUtils.copyProperties(snapshot, order, "items");
        order.setOrderNumber(generateTemporaryOrderNumber());
        order.setUser(userRepository.findById(actorUserId).orElseThrow(() -> new ResourceNotFoundException("User not found")));
        order.setPaymentStatus(PaymentStatus.PAID);
        order.setStatus(OrderStatus.PLACED);
        order.setStockCommitted(true);
        order.setCreatedBy(actorUserId);
        order.setModifiedBy(actorUserId);
        var items = new ArrayList<OrderItem>();
        for (var line : snapshot.getItems()) {
            var product = locked.get(line.productId());
            var stockChange=inventory.apply(product, -line.quantity(), "ONLINE_SALE", checkoutId, actorUserId);
            var item = new OrderItem();
            item.setOrder(order); item.setProduct(product); item.setProductName(line.productName());
            item.setQuantity(line.quantity()); item.setUnitPrice(line.unitPrice()); item.setLineTotal(line.lineTotal());
            item.recordInventoryCost(stockChange);
            items.add(item);
        }
        order.setItems(items);
        var saved = orderRepository.save(order);
        saved.setOrderNumber(generateOrderNumber(saved.getOrderId()));
        addTrackingEvent(saved, OrderStatus.PLACED, null, "Payment completed; order placed", actorUserId);
        TaxService.Quote quote;
        try { quote = json.readValue(snapshot.getTaxSnapshot(), TaxService.Quote.class); }
        catch (Exception ex) { throw new IllegalStateException("Unable to read checkout quote", ex); }
        invoices.issue(saved, quote);
        var response = toOrderDetailResponse(orderRepository.save(saved));
        events.publishEvent(new OrderPlacedEvent(response));
        return response;
    }

    @Transactional(readOnly = true)
    public List<OrderSummaryResponse> getMyOrders() {
        Long userId = getCurrentUserId();
        return orderRepository.findByUserUserIdOrderByCreatedDtDesc(userId).stream()
                .map(this::toOrderSummaryResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public OrderDetailResponse getOrderDetails(Long orderId) {
        Order order = loadOrderWithDetails(orderId);
        authorizeOrderAccess(order);
        return toOrderDetailResponse(order);
    }

    @Transactional(readOnly = true)
    public List<OrderTrackingResponse> getOrderTracking(Long orderId) {
        Order order = loadOrderWithDetails(orderId);
        authorizeOrderAccess(order);
        return orderTrackingEventRepository.findByOrderOrderIdOrderByEventTimeAsc(orderId).stream()
                .map(this::toOrderTrackingResponse)
                .toList();
    }

    @Transactional
    public OrderDetailResponse cancelOrder(Long orderId, CancelOrderRequest request) {
        Long actorUserId = getCurrentUserId();
        Order order = loadOrderForUpdate(orderId);
        authorizeOrderAccess(order);

        if (EnumSet.of(OrderStatus.SHIPPED, OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED, OrderStatus.RETURNED, OrderStatus.REFUNDED, OrderStatus.REFUND_IN_PROCESS)
                .contains(order.getStatus())) {
            throw new BadRequestException("Order cannot be cancelled at status: " + order.getStatus());
        }
        if (order.getStatus() == OrderStatus.CANCELLED) {
            throw new BadRequestException("Order is already cancelled");
        }

        restockOrderItems(order, actorUserId);
        order.setStatus(OrderStatus.CANCELLED);
        order.setModifiedBy(actorUserId);

        String note = trimToNull(request != null ? request.note() : null);
        addTrackingEvent(order, OrderStatus.CANCELLED, null, note != null ? note : "Order cancelled", actorUserId);
        return toOrderDetailResponse(orderRepository.save(order));
    }

    @Transactional(readOnly = true)
    public OrderPageResponse getAllOrdersForAdmin(int page, int size) {
        return getAllOrdersForAdmin(page, size, null);
    }

    @Transactional(readOnly = true)
    public OrderPageResponse getAllOrdersForAdmin(int page, int size, String source) {
        ensureAdmin();
        String filter = source == null || source.isBlank() ? null : source.trim().toUpperCase(java.util.Locale.ROOT);
        if (filter != null && !java.util.Set.of("ONLINE", "BACKOFFICE").contains(filter)) {
            throw new BadRequestException("Order source must be ONLINE or BACKOFFICE");
        }
        if (page < 0) {
            throw new BadRequestException("Page must be greater than or equal to 0");
        }
        if (size < 1 || size > MAX_ADMIN_PAGE_SIZE) {
            throw new BadRequestException("Size must be between 1 and " + MAX_ADMIN_PAGE_SIZE);
        }

        Page<Order> orderPage = orderRepository.findForAdmin(filter,
                PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdDt", "orderId")));
        List<OrderSummaryResponse> content = orderPage.getContent().stream()
                .map(this::toOrderSummaryResponse)
                .toList();
        return new OrderPageResponse(
                content,
                orderPage.getNumber(),
                orderPage.getSize(),
                orderPage.getTotalElements(),
                orderPage.getTotalPages(),
                orderPage.isFirst(),
                orderPage.isLast());
    }

    @Transactional
    public OrderDetailResponse updateOrderStatusForAdmin(Long orderId, UpdateOrderStatusRequest request) {
        ensureAdmin();
        if (!securityUtil.hasRole("SUPER_ADMIN") && (request.paymentStatus() != null
                || request.status() == OrderStatus.REFUND_IN_PROCESS || request.status() == OrderStatus.REFUNDED)) {
            throw new UnauthorizedException("Only super admins can manage payment status and refunds");
        }
        Long actorUserId = getCurrentUserId();
        Order order = loadOrderForUpdate(orderId);

        if (!isValidTransition(order.getStatus(), request.status())) {
            throw new BadRequestException(
                    "Invalid order status transition: " + order.getStatus() + " -> " + request.status());
        }
        Courier courier = request.courier();
        String awbNumber = normalizeAwbNumber(request.awbNumber());
        if ((courier == null) != (awbNumber == null)) {
            throw new BadRequestException("Select the courier and enter its AWB number together");
        }
        // Online customers track their parcel by AWB; offline sales may be handed over in person.
        boolean shipping = request.status() == OrderStatus.SHIPPED && order.getStatus() != OrderStatus.SHIPPED;
        if (shipping && !"BACKOFFICE".equals(order.getSource()) && courier == null
                && (order.getCourier() == null || order.getAwbNumber() == null)) {
            throw new BadRequestException("Select the courier and enter its AWB number when shipping an online order");
        }
        boolean shipmentChanged = courier != null
                && (courier != order.getCourier() || !awbNumber.equals(order.getAwbNumber()));

        if ((request.status() == OrderStatus.CANCELLED || request.status() == OrderStatus.RETURNED) && order.getStatus() != request.status()) {
            if(request.status()==OrderStatus.RETURNED && (request.note()==null||request.note().isBlank()))
                throw new BadRequestException("Confirm the returned goods were received and are suitable for resale in the update note");
            restockOrderItems(order, actorUserId);
        }
        if (request.status() == OrderStatus.SHIPPED && request.expectedDeliveryDate() == null) {
            throw new BadRequestException("Expected delivery date is required when shipping an order");
        }

        order.setStatus(request.status());
        if (request.expectedDeliveryDate() != null) {
            order.setExpectedDeliveryDate(request.expectedDeliveryDate());
        }
        if (request.paymentStatus() != null) {
            order.setPaymentStatus(request.paymentStatus());
        }
        if (shipmentChanged) {
            order.setCourier(courier);
            order.setAwbNumber(awbNumber);
        }
        order.setModifiedBy(actorUserId);

        String note = trimToNull(request.note());
        String shipmentNote = shipmentChanged ? "Shipped via " + courier.label() + ", AWB " + awbNumber : null;
        if (note == null) {
            note = shipmentNote != null ? shipmentNote : "Status updated to " + request.status();
        } else if (shipmentNote != null) {
            note = note + " (" + shipmentNote + ")";
        }
        addTrackingEvent(order, request.status(), trimToNull(request.location()), note, actorUserId);
        return toOrderDetailResponse(orderRepository.save(order));
    }

    /** AWB numbers are pasted from courier receipts: drop spaces, upper-case letters, then check the format. */
    static String normalizeAwbNumber(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String awb = value.replaceAll("\\s+", "").toUpperCase(java.util.Locale.ROOT);
        if (!awb.matches("[A-Z0-9-]{4,40}")) {
            throw new BadRequestException("AWB number must be 4 to 40 letters, digits or hyphens");
        }
        return awb;
    }

    private Order loadOrderForUpdate(Long id) {
        return orderRepository.findForPaymentUpdate(id).orElseThrow(() -> new ResourceNotFoundException("Order not found"));
    }

    private void restockOrderItems(Order order, Long actorUserId) {
        if(Boolean.FALSE.equals(order.getStockCommitted())) return;
        if(order.getStockCommitted()==null && EnumSet.of(OrderStatus.CANCELLED,OrderStatus.REFUND_IN_PROCESS,OrderStatus.REFUNDED,OrderStatus.RETURNED).contains(order.getStatus())) return;
        var locked=inventory.lock(order.getItems().stream().map(item -> item.getProduct().getProductId()).toList());
        var quantities=new java.util.TreeMap<Long,Integer>();
        for(var item:order.getItems()) quantities.merge(item.getProduct().getProductId(),item.getQuantity(),Math::addExact);
        quantities.forEach((id,quantity) -> {
            var lines=order.getItems().stream().filter(item->item.getProduct().getProductId().equals(id)).toList();
            BigDecimal legacyCost=null;
            if(lines.stream().allMatch(item->item.getPurchaseCostAtSale()!=null))
                legacyCost=lines.stream().map(item->item.getPurchaseCostAtSale().multiply(BigDecimal.valueOf(item.getQuantity())))
                    .reduce(BigDecimal.ZERO,BigDecimal::add).divide(BigDecimal.valueOf(quantity),4,RoundingMode.HALF_UP);
            inventory.restore(locked.get(id),quantity,order.getOrderId().toString(),actorUserId,
                lines.stream().map(OrderItem::getStockMovementKey).filter(java.util.Objects::nonNull).toList(),legacyCost);
        });
        order.setStockCommitted(false);
    }

    private void addTrackingEvent(Order order, OrderStatus status, String location, String note, Long actorUserId) {
        OrderTrackingEvent event = new OrderTrackingEvent();
        event.setOrder(order);
        event.setStatus(status);
        event.setLocation(location);
        event.setNote(note);
        event.setCreatedBy(actorUserId);
        order.getTrackingEvents().add(event);
    }

    private void authorizeOrderAccess(Order order) {
        if (securityUtil.hasRole("ADMIN") || securityUtil.hasRole("SUPER_ADMIN")) {
            return;
        }
        Long currentUserId = getCurrentUserId();
        if (order.getUser()==null || !order.getUser().getUserId().equals(currentUserId)) {
            throw new UnauthorizedException("You are not authorized to access this order");
        }
    }

    private void ensureAdmin() {
        if (!securityUtil.hasRole("ADMIN") && !securityUtil.hasRole("SUPER_ADMIN")) {
            throw new UnauthorizedException("Admin role is required");
        }
    }

    private Order loadOrderWithDetails(Long orderId) {
        return orderRepository.findWithDetailsByOrderId(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found"));
    }

    private boolean isValidTransition(OrderStatus from, OrderStatus to) {
        if (from == to) {
            return true;
        }
        Set<OrderStatus> allowedTargets = VALID_STATUS_TRANSITIONS.get(from);
        return allowedTargets != null && allowedTargets.contains(to);
    }

    private Long getCurrentUserId() {
        String sub = securityUtil.getCurrentSub();
        try {
            return Long.parseLong(sub);
        } catch (NumberFormatException ex) {
            throw new UnauthorizedException("Invalid authenticated user");
        }
    }

    private String generateTemporaryOrderNumber() {
        return "TMP-" + System.currentTimeMillis();
    }

    private String generateOrderNumber(Long orderId) {
        return "ORD-" + String.format("%08d", orderId);
    }

    // private BigDecimal safeMoney(BigDecimal value) {
    //     if (value == null) {
    //         return ZERO;
    //     }
    //     if (value.compareTo(BigDecimal.ZERO) < 0) {
    //         throw new BadRequestException("Amount values cannot be negative");
    //     }
    //     return value.setScale(2, RoundingMode.HALF_UP);
    // }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private BigDecimal safeWeightKg(Product product) {
        BigDecimal weightKg = product != null ? product.getWeightKg() : null;
        if (weightKg == null) {
            return BigDecimal.ZERO;
        }
        if (weightKg.compareTo(BigDecimal.ZERO) < 0) {
            throw new BadRequestException("Product weight cannot be negative: " + product.getProductId());
        }
        return weightKg.setScale(3, RoundingMode.HALF_UP);
    }

    // private String normalizeCurrency(String currency) {
    //     String normalized = trimToNull(currency);
    //     if (normalized == null) {
    //         return "INR";
    //     }
    //     if (normalized.length() != 3) {
    //         throw new BadRequestException("Currency must be 3 characters");
    //     }
    //     return normalized.toUpperCase(Locale.ROOT);
    // }

    private OrderSummaryResponse toOrderSummaryResponse(Order order) {
        Long userId = order.getUser() == null ? null : order.getUser().getUserId();
        Customer customer = order.getBuyerName() != null ? null
                : order.getCustomerId() != null ? customerRepository.findById(order.getCustomerId()).orElse(null)
                : userId == null ? null : customerRepository.findByUserUserId(userId).orElse(null);
        return new OrderSummaryResponse(
                order.getOrderId(),
                order.getOrderNumber(),
                order.getStatus(),
                order.getPaymentStatus(),
                order.getTotalAmount(),
                order.getCurrency(),
                order.getCreatedDt(), invoices.number(order.getOrderId()), order.getSource(),
                order.getCouponId(), order.getCouponCode(),
                order.getCustomerId() != null ? order.getCustomerId() : customer == null ? null : customer.getCustomerId(),
                order.getBuyerName() != null ? order.getBuyerName() : customer == null ? null : customer.getFirstName(),
                order.getBuyerName() != null || customer == null ? null : customer.getLastName(),
                order.getBuyerEmail() != null ? order.getBuyerEmail() : order.getUser() == null ? null : order.getUser().getEmail(),
                order.getCourier() == null ? null : order.getCourier().label(), order.getAwbNumber());
    }

    private OrderDetailResponse toOrderDetailResponse(Order order) {
        List<OrderItemResponse> itemResponses = order.getItems().stream()
                .map(this::toOrderItemResponse)
                .toList();
        List<OrderTrackingResponse> trackingResponses = order.getTrackingEvents().stream()
                .sorted(Comparator.comparing(OrderTrackingEvent::getEventTime))
                .map(this::toOrderTrackingResponse)
                .toList();

        Long userId = order.getUser()==null?null:order.getUser().getUserId();
        Customer customer = order.getCustomerId()!=null?customerRepository.findById(order.getCustomerId()).orElse(null):userId==null?null:customerRepository.findByUserUserId(userId).orElse(null);
        Address shippingAddress = resolveOrderAddress(order.getShippingAddressId(), userId);
        Address billingAddress = resolveOrderAddress(order.getBillingAddressId(), userId);

        return new OrderDetailResponse(
                order.getOrderId(),
                order.getOrderNumber(),
                userId,
                order.getBuyerEmail()!=null?order.getBuyerEmail():order.getUser()==null?null:order.getUser().getEmail(),
                customer != null ? customer.getCustomerId() : null,
                order.getBuyerName()!=null?order.getBuyerName():customer != null ? customer.getFirstName() : null,
                order.getBuyerName()!=null?null:customer != null ? customer.getLastName() : null,
                order.getStatus(),
                order.getPaymentStatus(),
                order.getSubtotalAmount(),
                order.getShippingFee(),
                order.getTaxAmount(),
                order.getDiscountAmount(),
                order.getTotalAmount(),
                order.getCurrency(),
                order.getShippingAddressId(),
                order.getBillingAddressId(),
                order.getContactPhone(),
                order.getExpectedDeliveryDate(),
                shippingAddress != null ? toAddressResponse(shippingAddress) : null,
                billingAddress != null ? toAddressResponse(billingAddress) : null,
                order.getCreatedDt(),
                order.getModifiedDt(),
                itemResponses,
                trackingResponses, invoices.number(order.getOrderId()), order.getSource(), order.getBuyerAddress(),
                order.getDeliveryAddressSnapshot(), taxSnapshot(order), order.getCouponId(), order.getCouponCode(),
                order.getCouponActiveFrom(), order.getCouponActiveUntil(), order.getCouponMinimumSubtotal(),
                order.getCouponGlobalUsageLimit(), order.getCouponPerCustomerUsageLimit(),
                order.getShippingMethod(), order.getCourier(),
                order.getCourier() == null ? null : order.getCourier().label(), order.getAwbNumber(),
                order.getCourier() == null ? null : order.getCourier().trackingUrl(),
                order.getItems().stream().mapToInt(item -> item.getQuantity() == null ? 0 : item.getQuantity()).sum(),
                paymentSummary(order.getOrderId()));
    }

    /** Prefers the latest successful attempt; falls back to the latest attempt of any status. */
    private OrderDetailResponse.PaymentSummary paymentSummary(Long orderId) {
        var attempts = paymentTransactions.findByOrderOrderIdOrderByCreatedDtDesc(orderId);
        if (attempts.isEmpty()) return null;
        var paid = java.util.Set.of(
                com.astraval.ecommercebackend.modules.payment.PaymentTransactionStatus.SUCCESS,
                com.astraval.ecommercebackend.modules.payment.PaymentTransactionStatus.AUTHORIZED,
                com.astraval.ecommercebackend.modules.payment.PaymentTransactionStatus.CAPTURED,
                com.astraval.ecommercebackend.modules.payment.PaymentTransactionStatus.PAID);
        var chosen = attempts.stream().filter(t -> paid.contains(t.getStatus())).findFirst().orElse(attempts.get(0));
        return new OrderDetailResponse.PaymentSummary(
                chosen.getGateway() == null ? null : chosen.getGateway().name(),
                chosen.getStatus() == null ? null : chosen.getStatus().name(),
                chosen.getGatewayPaymentId(),
                chosen.getAmount(),
                chosen.getGatewayFee(),
                chosen.getGatewayFeeGst());
    }

    private TaxService.Quote taxSnapshot(Order order) {
        if(order.getTaxSnapshot()==null)return null;
        try{return json.readValue(order.getTaxSnapshot(),TaxService.Quote.class);}catch(Exception ex){throw new IllegalStateException("Invalid stored tax breakdown",ex);}
    }

    private Address resolveOrderAddress(Long addressId, Long userId) {
        if (addressId == null || userId == null) {
            return null;
        }
        return addressRepository.findByAddressIdAndUserUserId(addressId, userId).orElse(null);
    }

    private AddressResponse toAddressResponse(Address address) {
        return new AddressResponse(
                address.getAddressId(),
                address.getUser().getUserId(),
                address.getAddressType().name(),
                address.getFullName(),
                address.getPhoneNumber(),
                address.getLine1(),
                address.getLine2(),
                address.getLandmark(),
                address.getCity(),
                address.getDistrict(),
                address.getState(),
                address.getCountry(),
                address.getPostalCode(),
                address.getIsActive(),
                address.getCreatedAt(),
                address.getUpdatedAt());
    }

    private OrderItemResponse toOrderItemResponse(OrderItem item) {
        return new OrderItemResponse(
                item.getOrderItemId(),
                item.getProduct() != null ? item.getProduct().getProductId() : null,
                item.getProductName(),
                item.getUnitPrice(),
                item.getQuantity(),
                item.getLineTotal());
    }

    private OrderTrackingResponse toOrderTrackingResponse(OrderTrackingEvent event) {
        return new OrderTrackingResponse(
                event.getTrackingEventId(),
                event.getStatus(),
                event.getLocation(),
                event.getNote(),
                event.getEventTime(),
                event.getCreatedBy());
    }
}
