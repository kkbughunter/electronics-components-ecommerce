package com.astraval.ecommercebackend.modules.order;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.LocalDate;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import com.astraval.ecommercebackend.modules.user.User;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Data;

@Data
@Entity
@jakarta.persistence.EntityListeners(com.astraval.ecommercebackend.modules.catalog.CatalogCacheInvalidator.class)
@Table(name = "orders")
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "order_id")
    private Long orderId;

    @Column(name = "order_number", length = 40, nullable = false, unique = true)
    private String orderNumber;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;
    private Long customerId;
    private String source = "ONLINE";
    @Column(unique=true,length=80) private String manualRequestKey;
    @Column(length=64) private String manualRequestHash;
    private Boolean stockCommitted;
    private String buyerName;
    private String buyerEmail;
    private String buyerGstin;
    @Column(length=1000) private String buyerAddress;
    @Column(length=1000) private String deliveryAddressSnapshot;
    private String placeOfSupply;
    @Column(columnDefinition="TEXT") private String taxSnapshot;
    @Column(length=1000) private String priceChangeReason;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", length = 40, nullable = false)
    private OrderStatus status = OrderStatus.PLACED;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", length = 30, nullable = false)
    private PaymentStatus paymentStatus = PaymentStatus.PENDING;

    @Column(name = "subtotal_amount", precision = 12, scale = 2, nullable = false)
    private BigDecimal subtotalAmount = BigDecimal.ZERO;

    @Column(name = "shipping_fee", precision = 12, scale = 2, nullable = false)
    private BigDecimal shippingFee = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "shipping_method", length = 40)
    private com.astraval.ecommercebackend.modules.checkout.ShippingMethod shippingMethod;

    @Column(name = "tax_amount", precision = 12, scale = 2, nullable = false)
    private BigDecimal taxAmount = BigDecimal.ZERO;

    @Column(name = "discount_amount", precision = 12, scale = 2, nullable = false)
    private BigDecimal discountAmount = BigDecimal.ZERO;

    @Column(name = "coupon_id")
    private Long couponId;

    @Column(name = "coupon_code", length = 32)
    private String couponCode;

    @Column(name = "coupon_active_from") private Instant couponActiveFrom;
    @Column(name = "coupon_active_until") private Instant couponActiveUntil;
    @Column(name = "coupon_minimum_subtotal", precision = 12, scale = 2) private BigDecimal couponMinimumSubtotal;
    @Column(name = "coupon_global_usage_limit") private Integer couponGlobalUsageLimit;
    @Column(name = "coupon_per_customer_usage_limit") private Integer couponPerCustomerUsageLimit;

    @Column(name = "total_amount", precision = 12, scale = 2, nullable = false)
    private BigDecimal totalAmount = BigDecimal.ZERO;

    @Column(name = "currency", length = 3, nullable = false)
    private String currency = "INR";

    @Column(name = "shipping_address_id")
    private Long shippingAddressId;

    @Column(name = "billing_address_id")
    private Long billingAddressId;

    @Column(name = "contact_phone", length = 30)
    private String contactPhone;

    @Column(name = "expected_delivery_date")
    private LocalDate expectedDeliveryDate;

    /** Courier the parcel was handed to; set with awbNumber when the order ships. */
    @Enumerated(EnumType.STRING)
    @Column(name = "courier", length = 30)
    private Courier courier;

    /** Air waybill (consignment) number the courier tracks the parcel by. */
    @Column(name = "awb_number", length = 40)
    private String awbNumber;

    @Column(name = "created_by")
    private Long createdBy;

    @Column(name = "created_dt", nullable = false)
    private LocalDateTime createdDt;

    @Column(name = "modified_by")
    private Long modifiedBy;

    @Column(name = "modified_dt")
    private LocalDateTime modifiedDt;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<OrderItem> items = new ArrayList<>();

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<OrderTrackingEvent> trackingEvents = new ArrayList<>();

    @PrePersist
    void onCreate() {
        if (createdDt == null) {
            createdDt = LocalDateTime.now();
        }
        if (status == null) {
            status = OrderStatus.PLACED;
        }
        if (paymentStatus == null) {
            paymentStatus = PaymentStatus.PENDING;
        }
        if (subtotalAmount == null) {
            subtotalAmount = BigDecimal.ZERO;
        }
        if (shippingFee == null) {
            shippingFee = BigDecimal.ZERO;
        }
        if (taxAmount == null) {
            taxAmount = BigDecimal.ZERO;
        }
        if (discountAmount == null) {
            discountAmount = BigDecimal.ZERO;
        }
        if (totalAmount == null) {
            totalAmount = BigDecimal.ZERO;
        }
        if (currency == null || currency.isBlank()) {
            currency = "INR";
        }
    }

    @PreUpdate
    void onUpdate() {
        modifiedDt = LocalDateTime.now();
    }
}
