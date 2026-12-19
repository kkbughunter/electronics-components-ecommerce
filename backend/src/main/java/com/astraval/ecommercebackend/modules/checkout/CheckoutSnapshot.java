package com.astraval.ecommercebackend.modules.checkout;

import java.math.BigDecimal;
import java.util.List;
import java.time.Instant;
import org.springframework.beans.BeanUtils;
import com.astraval.ecommercebackend.modules.order.Order;
import lombok.Data;

/** Server-only quote; never serialize this object in a public API (it includes inventory cost). */
@Data
public class CheckoutSnapshot {
    private Long customerId;
    private String buyerName, buyerEmail, buyerGstin, buyerAddress, deliveryAddressSnapshot, placeOfSupply, taxSnapshot;
    private Long shippingAddressId, billingAddressId;
    private String contactPhone, currency;
    private BigDecimal subtotalAmount, shippingFee, taxAmount, discountAmount, totalAmount;
    private ShippingMethod shippingMethod;
    private Long couponId;
    private String couponCode;
    private BigDecimal originalShippingFee;
    private Instant couponActiveFrom, couponActiveUntil;
    private BigDecimal couponMinimumSubtotal;
    private Integer couponGlobalUsageLimit, couponPerCustomerUsageLimit;
    private List<Item> items;

    public record Item(Long productId, Long cartItemId, String productName, int quantity,
            BigDecimal unitPrice, BigDecimal lineTotal, BigDecimal purchaseCostAtSale) {}

    public static CheckoutSnapshot from(Order draft) {
        var snapshot = new CheckoutSnapshot();
        BeanUtils.copyProperties(draft, snapshot, "items");
        snapshot.setItems(draft.getItems().stream().map(item -> new Item(item.getProduct().getProductId(), null,
                item.getProductName(), item.getQuantity(), item.getUnitPrice(), item.getLineTotal(), item.getPurchaseCostAtSale())).toList());
        return snapshot;
    }
}
