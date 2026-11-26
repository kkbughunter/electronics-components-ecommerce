package com.astraval.ecommercebackend.modules.backoffice.customer;
import com.astraval.ecommercebackend.modules.backoffice.company.States;
import static com.astraval.ecommercebackend.modules.backoffice.api.BackofficeDtos.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.astraval.ecommercebackend.modules.customer.*;
import com.astraval.ecommercebackend.common.exception.*;

@Service @Transactional
public class BusinessCustomerService {
    private final CustomerRepository customers;
    public BusinessCustomerService(CustomerRepository customers) {this.customers=customers;}
    public record Buyer(Long id,String firstName,String lastName,String customerType,String businessName,String email,
        String phone,String address,String stateCode,String gstin,boolean active,java.time.LocalDateTime createdAt) {}
    public List<Buyer> list(String query) {
        String q=query==null?"":query.toLowerCase(Locale.ROOT).trim();
        return customers.findAll().stream().map(this::dto).filter(c->(c.firstName()+" "+c.lastName()+" "+c.businessName()+" "+c.phone()+" "+c.email()).toLowerCase(Locale.ROOT).contains(q)).toList();
    }
    public Buyer get(Long id) {return dto(customers.findById(id).orElseThrow(()->new ResourceNotFoundException("Customer not found")));}
    public Buyer save(Long id,CustomerInput input) {
        if(!Set.of("RESELLER","SCHOOL","COLLEGE","LOCAL").contains(input.customerType()))throw new BadRequestException("Only LOCAL, RESELLER, SCHOOL, and COLLEGE customers can be managed here");
        String state=States.code(input.stateCode());if(state==null)throw new BadRequestException("Select a valid state");
        String gstin=input.gstin()==null?null:input.gstin().trim().toUpperCase();
        if(gstin!=null&&!gstin.isBlank()&&(!gstin.matches("[0-9]{2}[A-Z0-9]{13}")||!gstin.startsWith(state)))throw new BadRequestException("GSTIN must match the billing state");
        var customer=id==null?new Customer():customers.findById(id).orElseThrow(()->new ResourceNotFoundException("Customer not found"));
        if (id != null && "ONLINE".equalsIgnoreCase(customer.getCustomerType()))
            throw new BadRequestException("Online customer details cannot be edited by administrators");
        customer.setFirstName(input.firstName().trim());customer.setLastName(input.lastName());customer.setCustomerType(input.customerType());customer.setBusinessName(input.businessName());
        customer.setContactEmail(input.email());customer.setContactPhone(input.phone());customer.setBusinessAddress(input.address());customer.setStateCode(state);customer.setGstin(gstin);customer.setIsActive(input.active());
        return dto(customers.save(customer));
    }
    public Buyer dto(Customer c) {
        var address=c.getBillingAddress();var user=c.getUser();
        return new Buyer(c.getCustomerId(),c.getFirstName(),c.getLastName(),c.getCustomerType()==null?"ONLINE":c.getCustomerType(),c.getBusinessName(),
            c.getContactEmail()!=null?c.getContactEmail():user==null?null:user.getEmail(),c.getContactPhone()!=null?c.getContactPhone():user==null?null:user.getPhoneNumber(),
            c.getBusinessAddress()!=null?c.getBusinessAddress():address==null?null:String.join(", ",java.util.stream.Stream.of(address.getLine1(),address.getLine2(),address.getCity(),address.getState(),address.getPostalCode()).filter(Objects::nonNull).toList()),
            c.getStateCode()!=null?c.getStateCode():address==null?null:States.code(address.getState()),c.getGstin(),Boolean.TRUE.equals(c.getIsActive()),c.getCreatedAt());
    }
}
