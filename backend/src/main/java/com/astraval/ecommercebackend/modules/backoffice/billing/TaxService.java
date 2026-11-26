package com.astraval.ecommercebackend.modules.backoffice.billing;
import com.astraval.ecommercebackend.modules.backoffice.company.States;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import org.springframework.stereotype.Service;
import com.astraval.ecommercebackend.common.exception.BadRequestException;

@Service
public class TaxService {
    public record Input(Long productId, String name, String hsn, String unit, int quantity, BigDecimal catalogPrice,
            BigDecimal unitPrice, BigDecimal gstRate, BigDecimal purchaseCost) {}
    public record Line(Long productId, String name, String hsn, String unit, int quantity, BigDecimal catalogPrice,
            BigDecimal unitPrice, BigDecimal discount, BigDecimal taxable, BigDecimal gstRate, BigDecimal cgst,
            BigDecimal sgst, BigDecimal utgst, BigDecimal igst, BigDecimal tax, BigDecimal total) {}
    public record Quote(List<Line> lines, BigDecimal subtotal, BigDecimal discount, BigDecimal taxable, BigDecimal cgst,
            BigDecimal sgst, BigDecimal utgst, BigDecimal igst, BigDecimal tax, BigDecimal total, String jurisdiction) {}
    public static BigDecimal money(BigDecimal value) { return value.setScale(2, RoundingMode.HALF_UP); }
    public static BigDecimal taxAmount(BigDecimal base, BigDecimal rate) {
        return base.multiply(rate).divide(new BigDecimal("100"),2,RoundingMode.HALF_UP);
    }
    public Quote calculate(List<Input> inputs, BigDecimal discount, String sellerState, String destinationState) {
        if (inputs == null || inputs.isEmpty() || inputs.size()>200) throw new BadRequestException("Select between 1 and 200 products");
        BigDecimal subtotal=BigDecimal.ZERO;
        var seen = new HashSet<Long>();
        for (var item: inputs) {
            if (item.productId()==null || !seen.add(item.productId())) throw new BadRequestException("Duplicate or missing product");
            if (item.quantity()<1 || item.unitPrice()==null || item.unitPrice().signum()<0 || item.unitPrice().scale()>2)
                throw new BadRequestException("Quantity and price must be valid");
            if (item.gstRate()==null || item.gstRate().signum()<0 || item.gstRate().compareTo(new BigDecimal("100"))>0)
                throw new BadRequestException("Invalid product GST rate");
            if (item.purchaseCost()==null) throw new BadRequestException("Purchase cost must be configured for " + item.name());
            subtotal=subtotal.add(item.unitPrice().multiply(BigDecimal.valueOf(item.quantity())));
        }
        discount=discount==null ? money(BigDecimal.ZERO) : discount;
        if (discount.signum()<0 || discount.scale()>2 || discount.compareTo(subtotal)>=0 && discount.signum()>0)
            throw new BadRequestException("Discount must be non-negative and below the subtotal");
        String seller=States.code(sellerState), destination=States.code(destinationState);
        if (destination==null) throw new BadRequestException("Select a valid Indian place-of-supply state");
        boolean estimated=seller==null, interstate=!estimated && !seller.equals(destination);
        boolean union=!interstate && Set.of("04","26","31","35","38").contains(destination);
        List<BigDecimal> allocated=new ArrayList<>(); BigDecimal used=BigDecimal.ZERO;
        for (var item:inputs) {
            BigDecimal share=subtotal.signum()==0 ? money(BigDecimal.ZERO) : discount.multiply(item.unitPrice())
                .multiply(BigDecimal.valueOf(item.quantity())).divide(subtotal,2,RoundingMode.DOWN);
            allocated.add(share); used=used.add(share);
        }
        int residual=discount.subtract(used).movePointRight(2).intValueExact();
        for(int i=0;i<residual;i++) allocated.set(i,allocated.get(i).add(new BigDecimal("0.01")));
        List<Line> lines=new ArrayList<>();
        BigDecimal cgst=BigDecimal.ZERO,sgst=BigDecimal.ZERO,utgst=BigDecimal.ZERO,igst=BigDecimal.ZERO,tax=BigDecimal.ZERO,taxable=BigDecimal.ZERO;
        for(int i=0;i<inputs.size();i++) {
            var item=inputs.get(i); BigDecimal base=money(item.unitPrice().multiply(BigDecimal.valueOf(item.quantity())).subtract(allocated.get(i)));
            if (base.compareTo(item.purchaseCost().multiply(BigDecimal.valueOf(item.quantity())))<=0)
                throw new BadRequestException("Effective selling price must be strictly above purchase cost for " + item.name());
            BigDecimal lineTax=taxAmount(base,item.gstRate()), central=money(BigDecimal.ZERO),state=central,ut=central,integrated=central;
            if(interstate) integrated=lineTax;
            else if(!estimated) {
                central=lineTax.divide(new BigDecimal("2"),2,RoundingMode.DOWN);
                if(union) ut=lineTax.subtract(central); else state=lineTax.subtract(central);
            }
            lines.add(new Line(item.productId(),item.name(),item.hsn(),item.unit(),item.quantity(),item.catalogPrice(),money(item.unitPrice()),
                allocated.get(i),base,item.gstRate(),central,state,ut,integrated,lineTax,base.add(lineTax)));
            taxable=taxable.add(base); tax=tax.add(lineTax);cgst=cgst.add(central);sgst=sgst.add(state);utgst=utgst.add(ut);igst=igst.add(integrated);
        }
        return new Quote(List.copyOf(lines),money(subtotal),money(discount),money(taxable),money(cgst),money(sgst),money(utgst),money(igst),money(tax),money(taxable.add(tax)),
            estimated?"ESTIMATED":interstate?"IGST":union?"CGST_UTGST":"CGST_SGST");
    }
}
