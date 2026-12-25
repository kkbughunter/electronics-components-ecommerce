package com.astraval.ecommercebackend.modules.customer;

import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.HashMap;
import java.math.BigDecimal;
import java.util.stream.Collectors;

import org.springframework.data.domain.PageRequest;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.common.exception.ResourceNotFoundException;
import com.astraval.ecommercebackend.common.exception.UnauthorizedException;
import com.astraval.ecommercebackend.common.util.SecurityUtil;
import com.astraval.ecommercebackend.modules.address.Address;
import com.astraval.ecommercebackend.modules.address.AddressService;
import com.astraval.ecommercebackend.modules.address.AddressType;
import com.astraval.ecommercebackend.modules.address.dto.AddressResponse;
import com.astraval.ecommercebackend.modules.address.dto.AddressUpsertRequest;
import com.astraval.ecommercebackend.modules.customer.dto.CustomerListResponse;
import com.astraval.ecommercebackend.modules.customer.dto.CustomerOrderMetrics;
import com.astraval.ecommercebackend.modules.customer.dto.NewUsersChartResponse;
import com.astraval.ecommercebackend.modules.customer.dto.NewUsersChartResponse.NewUsersMonth;
import com.astraval.ecommercebackend.modules.customer.dto.CustomerResponse;
import com.astraval.ecommercebackend.modules.customer.dto.UpdateCustomerRequest;
import com.astraval.ecommercebackend.modules.user.User;
import com.astraval.ecommercebackend.modules.user.UserRepository;
import com.astraval.ecommercebackend.modules.order.OrderRepository;

@Service
public class CustomerService {

    private final CustomerRepository customerRepository;
    private final AddressService addressService;
    private final SecurityUtil securityUtil;
    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private static final int SEARCH_LIMIT = 50;
    private static final ZoneId STORE_ZONE = ZoneId.of("Asia/Kolkata");
    private static final DateTimeFormatter MONTH_LABEL = DateTimeFormatter.ofPattern("MMM yy", Locale.ENGLISH);

    public CustomerService(
            CustomerRepository customerRepository,
            AddressService addressService,
            SecurityUtil securityUtil,
            UserRepository userRepository,
            OrderRepository orderRepository) {
        this.customerRepository = customerRepository;
        this.addressService = addressService;
        this.securityUtil = securityUtil;
        this.userRepository = userRepository;
        this.orderRepository = orderRepository;
    }

    @Transactional
    public CustomerResponse updateCurrentCustomer(UpdateCustomerRequest request) {
        Long currentUserId = getCurrentUserId();
        Customer customer = customerRepository.findByUserUserId(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Customer profile not found"));
        return updateCustomerInternal(customer, request);
    }

    @Transactional(readOnly = true)
    public List<CustomerListResponse> listAllCustomers() {
        Map<CustomerOrderKey, CustomerOrderMetrics> metricsByCustomer = new HashMap<>();
        for (CustomerOrderMetrics metrics : orderRepository.aggregateCustomerOrderMetrics()) {
            metricsByCustomer.put(new CustomerOrderKey(metrics.customerId(), metrics.userId()), metrics);
        }
        return customerRepository.findAll().stream()
                .map(customer -> toListResponse(customer, metricsByCustomer.get(new CustomerOrderKey(
                        customer.getCustomerId(), customer.getUser() == null ? null : customer.getUser().getUserId()))))
                .collect(Collectors.toList());
    }

    /** New customer registrations per month for the last 12 months, including months with none. */
    @Transactional(readOnly = true)
    public NewUsersChartResponse newUsersChart() {
        YearMonth first = YearMonth.now(STORE_ZONE).minusMonths(11);
        LocalDateTime since = first.atDay(1).atStartOfDay();
        Map<YearMonth, Long> counts = new HashMap<>();
        for (LocalDateTime createdAt : customerRepository.findCreatedAtSince(since)) {
            if (createdAt != null) {
                counts.merge(YearMonth.from(createdAt), 1L, Long::sum);
            }
        }
        List<NewUsersMonth> months = new ArrayList<>();
        long total = 0;
        for (int i = 0; i < 12; i++) {
            YearMonth month = first.plusMonths(i);
            long count = counts.getOrDefault(month, 0L);
            total += count;
            months.add(new NewUsersMonth(month.toString(), month.format(MONTH_LABEL), count));
        }
        return new NewUsersChartResponse(months, total);
    }

    /** Admin search by name, phone number or email. Returns at most 50 customers, newest first. */
    @Transactional(readOnly = true)
    public List<CustomerListResponse> searchCustomers(String rawQuery) {
        String query = rawQuery == null ? "" : rawQuery.trim().toLowerCase(Locale.ROOT);
        if (query.length() < 2) {
            throw new BadRequestException("Enter at least 2 characters to search");
        }
        String digits = query.replaceAll("\\D", "");
        boolean useDigits = digits.length() >= 3;
        List<Customer> customers = customerRepository.searchAdmin(
                "%" + query + "%",
                useDigits,
                "%" + digits + "%",
                PageRequest.of(0, SEARCH_LIMIT));
        if (customers.isEmpty()) {
            return List.of();
        }
        List<Long> customerIds = customers.stream().map(Customer::getCustomerId).toList();
        Map<Long, CustomerOrderMetrics> metricsByCustomer = orderRepository.aggregateCustomerOrderMetricsFor(customerIds).stream()
                .collect(Collectors.toMap(CustomerOrderMetrics::customerId, metrics -> metrics, (a, b) -> a));
        return customers.stream()
                .map(customer -> toListResponse(customer, metricsByCustomer.get(customer.getCustomerId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public CustomerResponse getCustomer(Long customerId) {
        Customer customer = customerRepository.findById(customerId)
                .orElseThrow(() -> new ResourceNotFoundException("Customer not found"));
        assertCanAccessCustomer(customer);
        return toResponse(customer);
    }

    @Transactional(readOnly = true)
    public CustomerResponse getCurrentCustomer() {
        Long currentUserId = getCurrentUserId();
        Customer customer = customerRepository.findByUserUserId(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Customer profile not found"));
        return toResponse(customer);
    }

    @Transactional
    public CustomerResponse activateCustomer(Long customerId) {
        return updateCustomerStatus(customerId, true);
    }

    @Transactional
    public CustomerResponse deactivateCustomer(Long customerId) {
        return updateCustomerStatus(customerId, false);
    }

    private CustomerResponse updateCustomerInternal(Customer customer, UpdateCustomerRequest request) {
        mapCustomerFields(customer, request.firstName(), request.lastName(), request.gender(), request.dateOfBirth());
        User user = customer.getUser();
        if (user != null) {
            user.setPhoneNumber(request.phoneNumber().trim());
        }

        Long userId = (customer.getUser() == null ? null : customer.getUser().getUserId());
        customer.setBillingAddress(resolveAddressUpsert(
                userId,
                AddressType.BILLING,
                request.billingAddress(),
                customer.getBillingAddress()));
        customer.setShippingAddress(resolveAddressUpsert(
                userId,
                AddressType.SHIPPING,
                request.shippingAddress(),
                customer.getShippingAddress()));

        syncUserCheckoutDefaults(customer, request.phoneNumber());
        return toResponse(customerRepository.save(customer));
    }

    private void syncUserCheckoutDefaults(Customer customer, String profilePhoneNumber) {
        User user = customer.getUser();
        if (user == null) {
            return;
        }

        user.setDefaultBillingAddressId(
                customer.getBillingAddress() != null ? customer.getBillingAddress().getAddressId() : null);
        user.setDefaultShippingAddressId(
                customer.getShippingAddress() != null ? customer.getShippingAddress().getAddressId() : null);

        String preferredPhone = trimToNull(profilePhoneNumber);
        if (preferredPhone == null && customer.getShippingAddress() != null) {
            preferredPhone = trimToNull(customer.getShippingAddress().getPhoneNumber());
        }
        if (preferredPhone == null && customer.getBillingAddress() != null) {
            preferredPhone = trimToNull(customer.getBillingAddress().getPhoneNumber());
        }
        if (preferredPhone != null) {
            user.setPhoneNumber(preferredPhone);
        }
    }

    private CustomerResponse updateCustomerStatus(Long customerId, boolean isActive) {
        Customer customer = customerRepository.findById(customerId)
                .orElseThrow(() -> new ResourceNotFoundException("Customer not found"));
        assertCanAccessCustomer(customer);

        customer.setIsActive(isActive);
        User user = customer.getUser();
        if (user != null) {
            user.setIsActive(isActive);
            userRepository.save(user);
        }
        return toResponse(customerRepository.save(customer));
    }

    private void mapCustomerFields(
            Customer customer,
            String firstName,
            String lastName,
            String gender,
            java.time.LocalDate dateOfBirth) {
        customer.setFirstName(firstName.trim());
        customer.setLastName(trimToNull(lastName));
        customer.setGender(trimToNull(gender));
        customer.setDateOfBirth(dateOfBirth);
    }

    private Address resolveAddressUpsert(
            Long userId,
            AddressType expectedType,
            AddressUpsertRequest addressRequest,
            Address existingAddress) {
        if (addressRequest == null) {
            return existingAddress;
        }

        return addressService.upsertAddressForUser(userId, expectedType, addressRequest);
    }

    private void assertCanAccessCustomer(Customer customer) {
        if (isSuperAdmin()) {
            return;
        }

        Long currentUserId = getCurrentUserId();
        Long customerUserId = (customer.getUser() == null ? null : customer.getUser().getUserId());
        if (!currentUserId.equals(customerUserId)) {
            throw new UnauthorizedException("You are not allowed to access this customer profile");
        }
    }

    private boolean isSuperAdmin() {
        return securityUtil.hasRole("SUPER_ADMIN");
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private Long getCurrentUserId() {
        String sub = securityUtil.getCurrentSub();
        try {
            return Long.parseLong(sub);
        } catch (NumberFormatException ex) {
            throw new BadRequestException("Invalid authenticated user identifier");
        }
    }

    private CustomerResponse toResponse(Customer customer) {
        return new CustomerResponse(
                customer.getCustomerId(),
                (customer.getUser() == null ? null : customer.getUser().getUserId()),
                customer.getFirstName(),
                customer.getLastName(),
                customer.getGender() != null ? customer.getGender().toUpperCase(Locale.ROOT) : null,
                customer.getDateOfBirth(),
                customer.getUser() != null ? customer.getUser().getPhoneNumber() : null,
                customer.getBillingAddress() != null ? toAddressResponse(customer.getBillingAddress()) : null,
                customer.getShippingAddress() != null ? toAddressResponse(customer.getShippingAddress()) : null,
                customer.getIsActive(),
                customer.getCreatedAt(),
                customer.getUpdatedAt());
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

    private CustomerListResponse toListResponse(Customer customer, CustomerOrderMetrics metrics) {
        String state = trimToNull(customer.getStateCode());
        if (state == null && customer.getShippingAddress() != null) {
            state = trimToNull(customer.getShippingAddress().getState());
        }
        if (state == null && customer.getBillingAddress() != null) {
            state = trimToNull(customer.getBillingAddress().getState());
        }
        return new CustomerListResponse(
                customer.getCustomerId(),
                (customer.getUser() == null ? null : customer.getUser().getUserId()),
                customer.getFirstName(),
                customer.getLastName(),
                (customer.getUser() == null ? customer.getContactEmail() : customer.getUser().getEmail()),
                customer.getIsActive(),
                customer.getCreatedAt(),
                customer.getUser() == null ? null : customer.getUser().getLastLoginAt(),
                state,
                customer.getCustomerType(),
                metrics == null ? 0L : metrics.orderCount(),
                metrics == null ? BigDecimal.ZERO : metrics.totalOrderValue());
    }

    private record CustomerOrderKey(Long customerId, Long userId) {
    }
}

