package com.astraval.ecommercebackend.modules.order;

import java.util.HashSet;
import java.util.Locale;
import java.util.concurrent.Executor;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import com.astraval.ecommercebackend.common.util.EmailUtil;
import com.astraval.ecommercebackend.modules.address.dto.AddressResponse;
import com.astraval.ecommercebackend.modules.order.dto.OrderDetailResponse;
import com.astraval.ecommercebackend.modules.user.role.UserRoleMapRepository;
import lombok.extern.slf4j.Slf4j;

@Service
@Slf4j
public class OrderNotificationService {
    private final UserRoleMapRepository roles;
    private final EmailUtil mail;
    private final Executor executor;

    public OrderNotificationService(UserRoleMapRepository roles, EmailUtil mail,
            @Qualifier("orderNotificationExecutor") Executor executor) {
        this.roles = roles;
        this.mail = mail;
        this.executor = executor;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onOrderPlaced(OrderPlacedEvent event) {
        try {
            executor.execute(() -> notifyAdministrators(event.order()));
        } catch (Exception ex) {
            log.error("Could not queue administrator notification for order {}", event.order().orderNumber(), ex);
        }
    }

    private void notifyAdministrators(OrderDetailResponse order) {
        try {
            String body = body(order);
            var sent = new HashSet<String>();
            for (String address : roles.findActiveOrderNotificationEmails()) {
                if (address == null || address.isBlank()) continue;
                String recipient = address.trim().toLowerCase(Locale.ROOT);
                if (!sent.add(recipient)) continue;
                try {
                    if (!mail.sendTextEmail(recipient, "New order " + order.orderNumber(), body)) {
                        log.warn("New-order email failed for order {}", order.orderNumber());
                    }
                } catch (Exception ex) {
                    log.warn("New-order email failed for order {}", order.orderNumber(), ex);
                }
            }
        } catch (Exception ex) {
            // The order is already committed; notification errors must not fail checkout.
            log.error("Could not notify administrators for order {}", order.orderNumber(), ex);
        }
    }

    private String body(OrderDetailResponse order) {
        String currency = order.currency() + " ";
        var text = new StringBuilder("A new order has been received.\n\n")
                .append("Order: ").append(order.orderNumber())
                .append("\nPlaced: ").append(order.createdDt())
                .append("\nCustomer: ").append(join(order.customerFirstName(), order.customerLastName()))
                .append("\nEmail: ").append(order.userEmail())
                .append("\nPhone: ").append(order.contactPhone())
                .append("\nOrder status: ").append(order.status())
                .append("\nPayment status: ").append(order.paymentStatus())
                .append("\nShipping address: ").append(order.deliveryAddressSnapshot()!=null?order.deliveryAddressSnapshot():address(order.shippingAddress()))
                .append("\nBilling address: ").append(order.buyerAddress()!=null?order.buyerAddress():address(order.billingAddress()))
                .append("\n\nOrder items:\n");
        for (var item : order.items()) {
            text.append("\n").append(item.productName()).append(" (Product ID: ").append(item.productId())
                    .append(")\nQuantity: ").append(item.quantity())
                    .append("\nUnit price: ").append(currency).append(item.unitPrice())
                    .append("\nLine total: ").append(currency).append(item.lineTotal()).append("\n");
        }
        return text.append("\nSubtotal: ").append(currency).append(order.subtotalAmount())
                .append("\nShipping: ").append(currency).append(order.shippingFee())
                .append("\nTax: ").append(currency).append(order.taxAmount())
                .append("\nDiscount: ").append(currency).append(order.discountAmount())
                .append("\nTotal: ").append(currency).append(order.totalAmount()).append("\n").toString();
    }

    private String address(AddressResponse address) {
        return address == null ? "Not provided" : join(address.fullName(), address.phoneNumber(), address.line1(),
                address.line2(), address.landmark(), address.city(), address.district(), address.state(),
                address.country(), address.postalCode());
    }

    private String join(String... values) {
        return Stream.of(values).filter(value -> value != null && !value.isBlank()).collect(Collectors.joining(", "));
    }
}
