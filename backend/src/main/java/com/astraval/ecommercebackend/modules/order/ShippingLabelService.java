package com.astraval.ecommercebackend.modules.order;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.common.exception.ResourceNotFoundException;
import com.astraval.ecommercebackend.modules.address.Address;
import com.astraval.ecommercebackend.modules.address.AddressRepository;
import com.astraval.ecommercebackend.modules.backoffice.company.CompanyService;
import com.astraval.ecommercebackend.modules.customer.Customer;
import com.astraval.ecommercebackend.modules.customer.CustomerRepository;

@Service
public class ShippingLabelService {

    public static final int MAX_LABELS_PER_SHEET = 200;

    private final OrderRepository orders;
    private final AddressRepository addresses;
    private final CustomerRepository customers;
    private final CompanyService company;
    private final ShippingLabelPdfRenderer renderer;

    public ShippingLabelService(OrderRepository orders, AddressRepository addresses, CustomerRepository customers,
            CompanyService company, ShippingLabelPdfRenderer renderer) {
        this.orders = orders;
        this.addresses = addresses;
        this.customers = customers;
        this.company = company;
        this.renderer = renderer;
    }

    @Transactional(readOnly = true)
    public byte[] render(List<Long> orderIds) {
        if (orderIds == null || orderIds.isEmpty()) {
            throw new BadRequestException("Select at least one order to print labels");
        }
        List<Long> distinct = new ArrayList<>(new LinkedHashSet<>(orderIds));
        if (distinct.size() > MAX_LABELS_PER_SHEET) {
            throw new BadRequestException("Print at most " + MAX_LABELS_PER_SHEET + " labels at a time");
        }
        var settings = company.get();
        var sender = new ShippingLabelPdfRenderer.Sender(settings.getBusinessName(), settings.getAddress(), settings.getPhone());
        List<ShippingLabelPdfRenderer.Label> labels = new ArrayList<>();
        for (Long orderId : distinct) {
            Order order = orders.findById(orderId)
                    .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + orderId));
            labels.add(toLabel(order));
        }
        return renderer.render(sender, labels);
    }

    private ShippingLabelPdfRenderer.Label toLabel(Order order) {
        Address shipping = order.getShippingAddressId() == null ? null
                : addresses.findById(order.getShippingAddressId()).orElse(null);
        Customer customer = order.getCustomerId() == null ? null
                : customers.findById(order.getCustomerId()).orElse(null);

        String name = firstNonBlank(
                shipping == null ? null : shipping.getFullName(),
                order.getBuyerName(),
                customer == null ? null : join(customer.getFirstName(), customer.getLastName()));
        String phone = firstNonBlank(shipping == null ? null : shipping.getPhoneNumber(), order.getContactPhone());
        String address = firstNonBlank(order.getDeliveryAddressSnapshot(), order.getBuyerAddress());
        String courier = order.getShippingMethod() == null ? null : order.getShippingMethod().label();
        return new ShippingLabelPdfRenderer.Label(courier, order.getOrderNumber(), name, address, phone);
    }

    private static String join(String first, String last) {
        return firstNonBlank(((first == null ? "" : first.trim()) + " " + (last == null ? "" : last.trim())).trim());
    }

    private static String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) return value.trim();
        }
        return null;
    }
}
