package com.astraval.ecommercebackend.modules.backoffice.finance;

import com.astraval.ecommercebackend.common.exception.*;
import com.astraval.ecommercebackend.common.util.SecurityUtil;
import com.astraval.ecommercebackend.modules.backoffice.company.CompanyService;
import com.astraval.ecommercebackend.modules.backoffice.inventory.StockMovementRepository;
import com.astraval.ecommercebackend.modules.order.*;
import com.astraval.ecommercebackend.modules.payment.*;
import java.math.*;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @Transactional
public class FinanceService {
    private final FinanceEntryRepository entries;
    private final OrderRepository orders;
    private final PaymentTransactionRepository payments;
    private final StockMovementRepository movements;
    private final FinanceStockService stock;
    private final CompanyService company;
    private final SecurityUtil security;
    public FinanceService(FinanceEntryRepository entries,OrderRepository orders,PaymentTransactionRepository payments,StockMovementRepository movements,
        FinanceStockService stock,CompanyService company,SecurityUtil security) {
        this.entries=entries;this.orders=orders;this.payments=payments;this.movements=movements;this.stock=stock;this.company=company;this.security=security;
    }
    public record EntryInput(String requestKey,LocalDate date,String category,BigDecimal amount,String reference,String description,Long orderId) {}
    public record CategoryOption(String value,String label,int cashDirection,int profitEffect) {}
    public List<CategoryOption> categories(){return Arrays.stream(FinanceCategory.values()).map(c->new CategoryOption(c.name(),c.label,c.cashDirection,c.profitEffect)).toList();}
    public FinanceEntry create(EntryInput input) {
        if(input==null)throw new BadRequestException("Entry is required");
        requireText(input.requestKey(),80,"Request key");requireText(input.reference(),200,"Reference");requireText(input.description(),500,"Description");
        if(input.date()==null||input.date().isBefore(LocalDate.of(2000,1,1))||input.date().isAfter(today()))throw new BadRequestException("Entry date must be between 2000-01-01 and today");
        if(input.amount()==null||input.amount().signum()<=0||input.amount().scale()>2||input.amount().compareTo(new BigDecimal("999999999999.99"))>0)throw new BadRequestException("Amount must be positive with at most two decimal places");
        FinanceCategory category;
        try{category=FinanceCategory.valueOf(input.category());}catch(Exception ex){throw new BadRequestException("Invalid finance category");}
        company.lock(); // Serialize request-key checks across retries and simultaneous submissions.
        var prior=entries.findByRequestKey(input.requestKey());
        if(prior.isPresent()) {
            var e=prior.get();
            if(!e.getEntryDate().equals(input.date())||e.getCategory()!=category||e.getAmount().compareTo(input.amount())!=0||!e.getReference().equals(input.reference().trim())||!e.getDescription().equals(input.description().trim())||!Objects.equals(e.getOrderId(),input.orderId()))throw new BadRequestException("Request key already used for different entry data");
            return e;
        }
        if(input.orderId()!=null&&!orders.existsById(input.orderId()))throw new BadRequestException("Linked order not found");
        var e=new FinanceEntry();e.setRequestKey(input.requestKey());e.setEntryDate(input.date());e.setCategory(category);e.setAmount(input.amount().setScale(2));
        e.setReference(input.reference().trim());e.setDescription(input.description().trim());e.setOrderId(input.orderId());e.setCreatedBy(actor());return entries.saveAndFlush(e);
    }
    public FinanceEntry voidEntry(Long id,String reason) {
        requireText(reason,500,"Void reason");company.lock();
        var e=entries.findById(id).orElseThrow(()->new ResourceNotFoundException("Finance entry not found"));
        if(e.getVoidedAt()!=null) {
            if(!e.getVoidReason().equals(reason.trim()))throw new BadRequestException("Entry was already voided with a different reason");
            return e;
        }
        e.setVoidedAt(LocalDateTime.now());e.setVoidedBy(actor());e.setVoidReason(reason.trim());return e;
    }
    public record SaleRow(Long orderId,String orderNumber,LocalDate date,String status,String paymentStatus,BigDecimal revenue,
        BigDecimal cost,BigDecimal gatewayCharges,BigDecimal grossProfit,boolean estimatedCost,int missingCostLines) {}
    public record Report(LocalDate from,LocalDate to,BigDecimal salesRevenue,BigDecimal salesTax,BigDecimal shippingCollected,BigDecimal customerFeeRecovery,
        BigDecimal inventoryCost,BigDecimal grossProfit,BigDecimal otherIncome,BigDecimal operatingExpenses,BigDecimal gatewayCharges,
        BigDecimal stockAdjustmentLoss,BigDecimal netProfit,int paidOrders,int unpaidOrders,BigDecimal unpaidOrderValue,
        int missingCostLines,int estimatedCostLines,int gatewayFeesToVerify,BigDecimal journalCashIn,BigDecimal journalCashOut,
        BigDecimal stockValue,BigDecimal knownStockValue,int stockProductsMissingCost,int estimatedStockProducts,
        List<SaleRow> sales,List<FinanceEntry> entries,List<FinanceStockService.StockRow> stock,List<CategoryOption> categories) {}

    @Transactional(readOnly=true)
    public Report report(LocalDate from,LocalDate to) {
        if(from==null||to==null||from.isAfter(to)||from.isBefore(LocalDate.of(2000,1,1))||to.isAfter(today())||ChronoUnit.DAYS.between(from,to)>3660)
            throw new BadRequestException("Choose a valid date range between 2000-01-01 and today (maximum 10 years)");
        var selected=orders.findForFinance(from.atStartOfDay(),to.plusDays(1).atStartOfDay());
        var transactions=payments.findForFinance(from.atStartOfDay(),to.plusDays(1).atStartOfDay()).stream()
            .filter(p->Set.of(PaymentTransactionStatus.SUCCESS,PaymentTransactionStatus.CAPTURED,PaymentTransactionStatus.PAID,PaymentTransactionStatus.REFUNDED).contains(p.getStatus()))
            .collect(Collectors.groupingBy(p->p.getOrder().getOrderId()));
        BigDecimal revenue=BigDecimal.ZERO,salesTax=BigDecimal.ZERO,shipping=BigDecimal.ZERO,recovery=BigDecimal.ZERO,cost=BigDecimal.ZERO,fees=BigDecimal.ZERO,unpaidValue=BigDecimal.ZERO;
        int paid=0,unpaid=0,missing=0,estimated=0,feesToVerify=0;
        var sales=new ArrayList<SaleRow>();
        for(var o:selected) {
            boolean reversed=o.getPaymentStatus()==PaymentStatus.REFUNDED||Set.of(OrderStatus.CANCELLED,OrderStatus.RETURNED,OrderStatus.REFUNDED,OrderStatus.REFUND_IN_PROCESS).contains(o.getStatus());
            boolean recognized=o.getPaymentStatus()==PaymentStatus.PAID&&!reversed;
            boolean expense=recognized||(reversed&&!Boolean.FALSE.equals(o.getStockCommitted()));
            var attempts=transactions.getOrDefault(o.getOrderId(),List.of());
            // Checkout collects its fee recovery above the invoice total; count it once, not once per attempt.
            BigDecimal recovered=recognized?attempts.stream().filter(p->p.getStatus()!=PaymentTransactionStatus.REFUNDED)
                .map(p->nz(p.getAmount()).subtract(nz(o.getTotalAmount())).max(BigDecimal.ZERO)).max(BigDecimal::compareTo).orElse(BigDecimal.ZERO):BigDecimal.ZERO;
            recovery=recovery.add(recovered);
            BigDecimal orderRevenue=recognized?nz(o.getTotalAmount()).subtract(nz(o.getTaxAmount())):BigDecimal.ZERO;
            orderRevenue=orderRevenue.add(recovered);
            BigDecimal orderCost=BigDecimal.ZERO;
            // A legacy refund with no commitment/return record has an unknown stock disposition.
            int unknown=reversed&&o.getStockCommitted()==null?1:0;boolean estimate=false;
            if(recognized) {paid++;salesTax=salesTax.add(nz(o.getTaxAmount()));shipping=shipping.add(nz(o.getShippingFee()));}
            if(!reversed&&!recognized&&!Boolean.FALSE.equals(o.getStockCommitted())) {unpaid++;unpaidValue=unpaidValue.add(nz(o.getTotalAmount()));}
            if(expense) {
                if(o.getItems().isEmpty())unknown++;
                for(var line:o.getItems()) {
                    var value=line.getInventoryCostTotal();
                    boolean legacy=line.getStockMovementKey()==null;
                    if(value==null&&legacy&&line.getPurchaseCostAtSale()!=null)value=line.getPurchaseCostAtSale().multiply(BigDecimal.valueOf(line.getQuantity()));
                    if(value==null)unknown++;
                    else orderCost=orderCost.add(value);
                    if(legacy||Boolean.TRUE.equals(line.getInventoryCostEstimated())){estimated++;estimate=true;}
                }
            }
            BigDecimal orderFees=attempts.stream().map(FinanceService::gatewayCharge).reduce(BigDecimal.ZERO,BigDecimal::add);
            if((recognized&&"ONLINE".equals(o.getSource())&&attempts.isEmpty())||attempts.stream().anyMatch(p->gatewayCharge(p).signum()==0))feesToVerify++;
            fees=fees.add(orderFees);revenue=revenue.add(orderRevenue);cost=cost.add(orderCost);missing+=unknown;
            sales.add(new SaleRow(o.getOrderId(),o.getOrderNumber(),o.getCreatedDt().toLocalDate(),o.getStatus().name(),o.getPaymentStatus().name(),money(orderRevenue),unknown>0?null:money(orderCost),money(orderFees),unknown>0?null:money(orderRevenue.subtract(orderCost)),estimate,unknown));
        }
        BigDecimal income=BigDecimal.ZERO,expenses=BigDecimal.ZERO,cashIn=BigDecimal.ZERO,cashOut=BigDecimal.ZERO;
        var journal=entries.findByEntryDateBetweenOrderByEntryDateDescIdDesc(from,to);
        for(var e:journal)if(e.getVoidedAt()==null) {
            var c=e.getCategory();
            if(c.profitEffect>0)income=income.add(e.getAmount());
            if(c.profitEffect<0)expenses=expenses.add(e.getAmount());
            if(c.cashDirection>0)cashIn=cashIn.add(e.getAmount());else cashOut=cashOut.add(e.getAmount());
        }
        BigDecimal adjustmentLoss=BigDecimal.ZERO;
        for(var m:movements.findBySourceAndCreatedAtGreaterThanEqualAndCreatedAtLessThan("CATALOG_ADJUSTMENT",from.atStartOfDay(),to.plusDays(1).atStartOfDay())) {
            if(m.getPieces()<0) {
                if(m.getTotalCost()==null)missing++;else adjustmentLoss=adjustmentLoss.add(m.getTotalCost());
                if(m.isEstimatedCost())estimated++;
            }
        }
        var inventory=stock.current();
        int unknownStock=(int)inventory.stream().filter(s->s.value()==null).count();
        BigDecimal knownStock=inventory.stream().map(FinanceStockService.StockRow::value).filter(Objects::nonNull).reduce(BigDecimal.ZERO,BigDecimal::add);
        BigDecimal gross=revenue.subtract(cost);
        BigDecimal net=gross.add(income).subtract(expenses).subtract(fees).subtract(adjustmentLoss);
        sales.sort(Comparator.comparing(SaleRow::date).thenComparing(SaleRow::orderId).reversed());
        return new Report(from,to,money(revenue),money(salesTax),money(shipping),money(recovery),money(cost),missing>0?null:money(gross),money(income),money(expenses),money(fees),money(adjustmentLoss),missing>0?null:money(net),paid,unpaid,money(unpaidValue),missing,estimated,feesToVerify,money(cashIn),money(cashOut),unknownStock>0?null:money(knownStock),money(knownStock),unknownStock,(int)inventory.stream().filter(FinanceStockService.StockRow::estimated).count(),sales,journal,inventory,categories());
    }
    // Razorpay's provider fee already includes its tax; Cashfree uses separate fields.
    // https://github.com/razorpay/markdown-docs/blob/master/api/payments/fetch-all-payments.md
    public static BigDecimal gatewayCharge(PaymentTransaction p) {return p.getGateway()==PaymentGateway.RAZORPAY?nz(p.getGatewayFee()).max(nz(p.getGatewayFeeGst())):nz(p.getGatewayFee()).add(nz(p.getGatewayFeeGst()));}
    private static BigDecimal nz(BigDecimal n){return n==null?BigDecimal.ZERO:n;}
    private static BigDecimal money(BigDecimal n){return n.setScale(2,RoundingMode.HALF_UP);}
    private static LocalDate today(){return LocalDate.now(ZoneId.of("Asia/Kolkata"));}
    private Long actor(){return Long.valueOf(security.getCurrentSub());}
    private void requireText(String value,int max,String field){if(value==null||value.isBlank()||value.length()>max)throw new BadRequestException(field+" is required (maximum "+max+" characters)");}
}
