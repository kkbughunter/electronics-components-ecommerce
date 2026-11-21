package com.astraval.ecommercebackend.modules.backoffice;
import java.math.*;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.context.event.ContextRefreshedEvent;
import org.springframework.context.event.EventListener;
import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.modules.product.Product;

@Service
public class CompanyService {
    private final CompanyDetailRepository repository;
    public CompanyService(CompanyDetailRepository repository) { this.repository=repository; }
    @EventListener(ContextRefreshedEvent.class)
    @Transactional public void initialize() {
        if(!repository.existsById(1L)){repository.saveAndFlush(new CompanyDetail());return;}
        var value=get();
        boolean changed=false;
        if(value.getPaymentFeePercentage()==null){value.setPaymentFeePercentage(new BigDecimal("2.00"));changed=true;}
        if(value.getCollectPaymentFee()==null){value.setCollectPaymentFee(true);changed=true;}
        if(changed)repository.saveAndFlush(value);
    }
    public CompanyDetail get() { return repository.findById(1L).orElseThrow(); }
    public CompanyDetail lock() { return repository.lock().orElseThrow(); }
    public record FeePolicy(boolean collectPaymentFee,BigDecimal paymentFeePercentage) {}
    @Transactional public CompanyDetail updateFeePolicy(FeePolicy input) {
        if(input==null||input.paymentFeePercentage()==null||input.paymentFeePercentage().signum()<0||input.paymentFeePercentage().compareTo(new BigDecimal("100"))>0)
            throw new BadRequestException("Payment fee percentage must be between 0 and 100");
        var value=lock();value.setCollectPaymentFee(input.collectPaymentFee());value.setPaymentFeePercentage(input.paymentFeePercentage().setScale(2,RoundingMode.HALF_UP));return repository.save(value);
    }
    public record Settings(String businessName,String address,String stateCode,String gstin,String phone,String email,
            boolean billingEnabled,boolean gstRegistered,String costPolicy,String invoicePrefix,String declaration) {}
    @Transactional
    public CompanyDetail update(Settings input) {
        var company=lock();
        if(input.businessName()==null || input.businessName().isBlank() || input.businessName().length()>200)
            throw new BadRequestException("Business name is required (up to 200 characters)");
        if(!Set.of("HIGHEST","LATEST","AVERAGE").contains(input.costPolicy()))throw new BadRequestException("Invalid purchase-cost policy");
        if(input.invoicePrefix()==null || !input.invoicePrefix().matches("[A-Z0-9]{1,3}"))throw new BadRequestException("Invoice prefix must be 1-3 uppercase letters or digits");
        String state=States.code(input.stateCode());
        if(input.billingEnabled() && (state==null || input.address()==null || input.address().isBlank()))throw new BadRequestException("Business address and state are required for live billing");
        String gstin=input.gstin()==null?null:input.gstin().trim().toUpperCase();
        if(gstin!=null && !gstin.isBlank() && (!gstin.matches("[0-9]{2}[A-Z0-9]{13}") || state!=null && !gstin.startsWith(state)))throw new BadRequestException("GSTIN must contain 15 characters and match the state code");
        if(input.billingEnabled() && input.gstRegistered() && (gstin==null || gstin.isBlank()))throw new BadRequestException("GSTIN is required for registered tax invoices");
        if(input.address()!=null && input.address().length()>1000 || input.declaration()!=null && input.declaration().length()>1000)throw new BadRequestException("Address/declaration is too long");
        company.setBusinessName(input.businessName().trim()); company.setAddress(input.address());company.setStateCode(state);company.setGstin(gstin);
        company.setPhone(input.phone());company.setEmail(input.email());company.setCostPolicy(input.costPolicy());company.setInvoicePrefix(input.invoicePrefix());
        company.setBillingEnabled(input.billingEnabled());company.setGstRegistered(input.gstRegistered());company.setDeclaration(input.declaration());
        return repository.save(company);
    }
    public BigDecimal cost(Product product) {
        return switch(get().getCostPolicy()) {
            case "LATEST" -> product.getLatestPurchaseCost()!=null?product.getLatestPurchaseCost():product.getPurchaseCost();
            case "AVERAGE" -> product.getAveragePurchaseCost()!=null?product.getAveragePurchaseCost():product.getPurchaseCost();
            default -> product.getPurchaseCost();
        };
    }
    public BigDecimal valuationCost(Product product) {
        return product.getAveragePurchaseCost()!=null?product.getAveragePurchaseCost():product.getPurchaseCost();
    }
    public void restoreValuation(Product product,BigDecimal originalUnitCost,int pieces) {
        if(originalUnitCost==null)return; // Historical orders have no verified original cost.
        int current=product.getStockQuantity()==null?0:product.getStockQuantity();
        BigDecimal currentCost=valuationCost(product);
        BigDecimal restored=current==0||currentCost==null?originalUnitCost:currentCost.multiply(BigDecimal.valueOf(current))
            .add(originalUnitCost.multiply(BigDecimal.valueOf(pieces))).divide(BigDecimal.valueOf((long)current+pieces),4,RoundingMode.HALF_UP);
        product.setAveragePurchaseCost(restored);
    }
    public void recordQuote(Product product, BigDecimal perPiece) {
        if(product.getPurchaseCost()==null || perPiece.compareTo(product.getPurchaseCost())>0) product.setPurchaseCost(perPiece);
    }
    public void recordReceipt(Product product, BigDecimal perPiece, int pieces) {
        int oldStock=product.getStockQuantity()==null?0:product.getStockQuantity();
        BigDecimal oldCost=product.getAveragePurchaseCost()!=null?product.getAveragePurchaseCost():product.getPurchaseCost();
        BigDecimal average=oldStock==0 || oldCost==null?perPiece:oldCost.multiply(BigDecimal.valueOf(oldStock))
            .add(perPiece.multiply(BigDecimal.valueOf(pieces))).divide(BigDecimal.valueOf((long)oldStock+pieces),4,RoundingMode.HALF_UP);
        product.setAveragePurchaseCost(average);product.setLatestPurchaseCost(perPiece);recordQuote(product,perPiece);
    }
}
