package com.astraval.ecommercebackend.modules.backoffice.billing;
import com.astraval.ecommercebackend.modules.backoffice.company.CompanyService;
import java.math.BigDecimal;
import java.time.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.astraval.ecommercebackend.modules.order.Order;
import com.astraval.ecommercebackend.common.exception.BadRequestException;

@Service
public class InvoiceService {
    private final InvoiceRepository invoices;private final CompanyService company;private final ObjectMapper json;private final InvoicePdfRenderer renderer;
    public InvoiceService(InvoiceRepository invoices,CompanyService company,ObjectMapper json,InvoicePdfRenderer renderer){this.invoices=invoices;this.company=company;this.json=json;this.renderer=renderer;}
    public record Seller(String name,String address,String state,String gstin,String phone,String email,String declaration) {}
    public record Snapshot(String number,String date,String orderNumber,Seller seller,String buyerName,String buyerAddress,String buyerGstin,
        String placeOfSupply,TaxService.Quote quote,BigDecimal shipping,BigDecimal total,boolean development,String paymentStatus,String deliveryAddress) {}
    @Transactional
    public Invoice issue(Order order,TaxService.Quote quote) {
        var existing=invoices.findByOrderId(order.getOrderId());if(existing.isPresent())return existing.get();
        var settings=company.lock();LocalDate today=LocalDate.now(ZoneId.of("Asia/Kolkata"));int start=today.getMonthValue()<4?today.getYear()-1:today.getYear();
        String fy=String.format("%02d%02d",start%100,(start+1)%100);
        if(!fy.equals(settings.getFinancialYear())){settings.setFinancialYear(fy);settings.setInvoiceSequence(0);}
        long next=settings.getInvoiceSequence()+1;if(next>999999)throw new BadRequestException("Invoice series exhausted; configure a new series");
        settings.setInvoiceSequence(next);String number=settings.getInvoicePrefix()+"/"+fy+"/"+String.format("%06d",next);
        boolean development=!settings.isBillingEnabled();
        var snapshot=validate(order,quote);
        snapshot=new Snapshot(number,today.toString(),snapshot.orderNumber(),snapshot.seller(),snapshot.buyerName(),snapshot.buyerAddress(),snapshot.buyerGstin(),snapshot.placeOfSupply(),quote,snapshot.shipping(),snapshot.total(),development,snapshot.paymentStatus(),snapshot.deliveryAddress());
        var invoice=new Invoice();invoice.setOrderId(order.getOrderId());invoice.setNumber(number);invoice.setDevelopment(development);
        try{invoice.setSnapshot(json.writeValueAsString(snapshot));}catch(Exception ex){throw new IllegalStateException(ex);}
        return invoices.save(invoice);
    }
    public Snapshot validate(Order order, TaxService.Quote quote) {
        var settings=company.get();
        boolean development=!settings.isBillingEnabled();
        if(!development && quote.lines().stream().anyMatch(line->line.hsn()==null||!line.hsn().matches("[0-9]{4,8}")))
            throw new BadRequestException("Configure each product's HSN before issuing a live invoice");
        if(!development && "ESTIMATED".equals(quote.jurisdiction()))throw new BadRequestException("Configure seller and destination states before billing");
        var seller=new Seller(settings.getBusinessName(),settings.getAddress(),settings.getStateCode(),settings.isGstRegistered()?settings.getGstin():null,settings.getPhone(),settings.getEmail(),settings.getDeclaration());
        var snapshot=new Snapshot("CHECKOUT",LocalDate.now(ZoneId.of("Asia/Kolkata")).toString(),order.getOrderNumber(),seller,order.getBuyerName(),order.getBuyerAddress(),order.getBuyerGstin(),order.getPlaceOfSupply(),quote,
            order.getShippingFee(),order.getTotalAmount(),development,order.getPaymentStatus().name(),order.getDeliveryAddressSnapshot());
        if(!development)renderer.validateLiveText(snapshot);
        return snapshot;
    }
    public String number(Long orderId) {return invoices.findByOrderId(orderId).map(Invoice::getNumber).orElse(null);}
    public Snapshot snapshot(Long orderId) {
        var invoice=invoices.findByOrderId(orderId).orElseThrow(()->new BadRequestException("This legacy order has no verified billing snapshot; a tax invoice cannot be reconstructed from current product data"));
        try{return json.readValue(invoice.getSnapshot(),Snapshot.class);}catch(Exception ex){throw new IllegalStateException("Unable to read invoice",ex);}
    }
}
