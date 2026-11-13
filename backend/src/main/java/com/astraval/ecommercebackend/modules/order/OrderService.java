package com.astraval.ecommercebackend.modules.order;

import java.math.BigDecimal;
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
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.annotation.Transactional;

import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.common.exception.ResourceNotFoundException;
import com.astraval.ecommercebackend.common.exception.UnauthorizedException;
import com.astraval.ecommercebackend.common.util.DeliveryFeeCalculator;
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
    private static final Map<OrderStatus, Set<OrderStatus>> VALID_STATUS_TRANSITIONS = Map.of(
            OrderStatus.PLACED, EnumSet.of(OrderStatus.CONFIRMED, OrderStatus.CANCELLED),
            OrderStatus.CONFIRMED, EnumSet.of(OrderStatus.PACKED, OrderStatus.CANCELLED),
            OrderStatus.PACKED, EnumSet.of(OrderStatus.SHIPPED, OrderStatus.CANCELLED),
            OrderStatus.SHIPPED, EnumSet.noneOf(OrderStatus.class),
            OrderStatus.CANCELLED, EnumSet.of(OrderStatus.REFUND_IN_PROCESS),
            OrderStatus.REFUND_IN_PROCESS, EnumSet.of(OrderStatus.REFUNDED),
            OrderStatus.REFUNDED, EnumSet.noneOf(OrderStatus.class));

    private final OrderRepository orderRepository;
    private final OrderTrackingEventRepository orderTrackingEventRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final CustomerRepository customerRepository;
    private final AddressRepository addressRepository;
    private final SecurityUtil securityUtil;
    private final ApplicationEventPublisher events;

    public OrderService(
            OrderRepository orderRepository,
            OrderTrackingEventRepository orderTrackingEventRepository,
            ProductRepository productRepository,
            UserRepository userRepository,
            CustomerRepository customerRepository,
            AddressRepository addressRepository,
            SecurityUtil securityUtil,
            ApplicationEventPublisher events) {
        this.orderRepository = orderRepository;
        this.orderTrackingEventRepository = orderTrackingEventRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.customerRepository = customerRepository;
        this.addressRepository = addressRepository;
        this.securityUtil = securityUtil;
        this.events = events;
    }

    @Transactional
    public OrderDetailResponse placeOrder(PlaceOrderRequest request) {
        if (request == null) {
            throw new BadRequestException("Order payload is required");
        }
        return placeOrderFromItems(request.items());
    }

    @Transactional
    public OrderDetailResponse placeOrderFromItems(List<PlaceOrderItemRequest> itemRequests) {
        Long actorUserId = getCurrentUserId();
        return createOrderFromItems(actorUserId, itemRequests);
    }

    private OrderDetailResponse createOrderFromItems(Long actorUserId, List<PlaceOrderItemRequest> itemRequests) {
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

        addressRepository.findByAddressIdAndUserUserIdAndIsActiveTrue(shippingAddressId, actorUserId)
                .orElseThrow(() -> new BadRequestException("Default shipping address not found or inactive"));
        addressRepository.findByAddressIdAndUserUserIdAndIsActiveTrue(billingAddressId, actorUserId)
                .orElseThrow(() -> new BadRequestException("Default billing address not found or inactive"));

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

            Product product = productRepository.findById(itemRequest.productId())
                    .orElseThrow(() -> new ResourceNotFoundException("Product not found: " + itemRequest.productId()));

            if (!Boolean.TRUE.equals(product.getIsActive())) {
                throw new BadRequestException("Inactive product cannot be ordered: " + product.getProductId());
            }

            int availableStock = product.getStockQuantity() != null ? product.getStockQuantity() : 0;
            if (itemRequest.quantity() > availableStock) {
                throw new BadRequestException("Insufficient stock for product: " + product.getProductId());
            }

            product.setStockQuantity(availableStock - itemRequest.quantity());
            product.setModifiedBy(actorUserId);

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
            orderItem.setProductName(product.getName());
            orderItem.setUnitPrice(unitPrice);
            orderItem.setQuantity(itemRequest.quantity());
            orderItem.setLineTotal(lineTotal);
            orderItems.add(orderItem);
        }

        BigDecimal shippingFee = DeliveryFeeCalculator.calculateShippingFee(totalWeightKg, totalItems);
        BigDecimal totalAmount = subtotal.add(shippingFee).add(totalTax).subtract(DISCOUNT_AMOUNT)
                .setScale(2, RoundingMode.HALF_UP);

        order.setSubtotalAmount(subtotal);
        order.setShippingFee(shippingFee);
        order.setTaxAmount(totalTax);
        order.setDiscountAmount(DISCOUNT_AMOUNT);
        order.setTotalAmount(totalAmount);
        order.setItems(orderItems);

        Order savedOrder = orderRepository.save(order);
        savedOrder.setOrderNumber(generateOrderNumber(savedOrder.getOrderId()));
        addTrackingEvent(savedOrder, OrderStatus.PLACED, null, "Order placed", actorUserId);

        Order updatedOrder = orderRepository.save(savedOrder);
        OrderDetailResponse response = toOrderDetailResponse(updatedOrder);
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
        Order order = loadOrderWithDetails(orderId);
        authorizeOrderAccess(order);

        if (EnumSet.of(OrderStatus.SHIPPED, OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED, OrderStatus.RETURNED)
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
        ensureAdmin();
        if (page < 0) {
            throw new BadRequestException("Page must be greater than or equal to 0");
        }
        if (size < 1 || size > MAX_ADMIN_PAGE_SIZE) {
            throw new BadRequestException("Size must be between 1 and " + MAX_ADMIN_PAGE_SIZE);
        }

        Page<Order> orderPage = orderRepository.findAll(PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdDt")));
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
        Order order = loadOrderWithDetails(orderId);

        if (!isValidTransition(order.getStatus(), request.status())) {
            throw new BadRequestException(
                    "Invalid order status transition: " + order.getStatus() + " -> " + request.status());
        }

        if (request.status() == OrderStatus.CANCELLED && order.getStatus() != OrderStatus.CANCELLED) {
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
        order.setModifiedBy(actorUserId);

        String note = trimToNull(request.note());
        if (note == null) {
            note = "Status updated to " + request.status();
        }
        addTrackingEvent(order, request.status(), trimToNull(request.location()), note, actorUserId);
        return toOrderDetailResponse(orderRepository.save(order));
    }

    private void restockOrderItems(Order order, Long actorUserId) {
        for (OrderItem item : order.getItems()) {
            Product product = item.getProduct();
            int currentStock = product.getStockQuantity() != null ? product.getStockQuantity() : 0;
            product.setStockQuantity(currentStock + item.getQuantity());
            product.setModifiedBy(actorUserId);
        }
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
        if (!order.getUser().getUserId().equals(currentUserId)) {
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
        return new OrderSummaryResponse(
                order.getOrderId(),
                order.getOrderNumber(),
                order.getStatus(),
                order.getPaymentStatus(),
                order.getTotalAmount(),
                order.getCurrency(),
                order.getCreatedDt());
    }

    private OrderDetailResponse toOrderDetailResponse(Order order) {
        List<OrderItemResponse> itemResponses = order.getItems().stream()
                .map(this::toOrderItemResponse)
                .toList();
        List<OrderTrackingResponse> trackingResponses = order.getTrackingEvents().stream()
                .sorted(Comparator.comparing(OrderTrackingEvent::getEventTime))
                .map(this::toOrderTrackingResponse)
                .toList();

        Long userId = order.getUser().getUserId();
        Customer customer = customerRepository.findByUserUserId(userId).orElse(null);
        Address shippingAddress = resolveOrderAddress(order.getShippingAddressId(), userId);
        Address billingAddress = resolveOrderAddress(order.getBillingAddressId(), userId);

        return new OrderDetailResponse(
                order.getOrderId(),
                order.getOrderNumber(),
                userId,
                order.getUser().getEmail(),
                customer != null ? customer.getCustomerId() : null,
                customer != null ? customer.getFirstName() : null,
                customer != null ? customer.getLastName() : null,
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
                trackingResponses);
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
