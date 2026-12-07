package com.astraval.ecommercebackend.modules.backoffice.company;

import java.math.*;
import java.util.*;
import org.springframework.context.event.ContextRefreshedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.common.util.DeliveryFeeCalculator;

@Service
public class DeliveryPricingService {
    public record RateInput(String stateCode,BigDecimal maxWeightKg,BigDecimal amount) {}
    private static final BigDecimal HALF=new BigDecimal("0.50"), MAX=new BigDecimal("3.00"), ZERO=new BigDecimal("0.00");
    private final DeliveryRateRepository rates;
    public DeliveryPricingService(DeliveryRateRepository rates){this.rates=rates;}

    @EventListener(ContextRefreshedEvent.class) @Transactional
    public void initialize(){
        if(rates.count()!=0)return;
        for(String state:States.ALL.keySet()) for(int half=1;half<=6;half++) {
            BigDecimal slab=HALF.multiply(BigDecimal.valueOf(half));
            rates.save(new DeliveryRate(state,slab,half<=2?new BigDecimal("50.00"):new BigDecimal("80.00")));
        }
    }
    public BigDecimal calculate(String state,BigDecimal weight,int items){
        if(items<=0)return ZERO;
        String code=States.code(state);
        BigDecimal value=weight==null?BigDecimal.ZERO:weight;
        if(value.signum()<0)throw new BadRequestException("Delivery weight cannot be negative");
        if(value.compareTo(MAX)>0)throw new BadRequestException("Orders above 3 kg cannot be delivered in one checkout");
        if(code==null)return DeliveryFeeCalculator.calculateShippingFee(value,items);
        BigDecimal slab=value.max(new BigDecimal("0.001")).divide(HALF,0,RoundingMode.CEILING).multiply(HALF).setScale(2);
        return rates.findByStateCodeAndMaxWeightKg(code,slab).orElseThrow(()->new BadRequestException("Delivery price is not configured for this state and weight")).getAmount().setScale(2,RoundingMode.HALF_UP);
    }
    public List<DeliveryRate> list(){return rates.findAllByOrderByStateCodeAscMaxWeightKgAsc();}
    @Transactional public List<DeliveryRate> replace(List<RateInput> input){
        if(input==null||input.size()!=States.ALL.size()*6)throw new BadRequestException("Provide all six delivery slabs for every Indian state");
        Set<String> keys=new HashSet<>();
        for(var row:input){String code=States.code(row.stateCode());String key=code+":"+(row.maxWeightKg()==null?"":row.maxWeightKg().stripTrailingZeros().toPlainString());
            if(code==null||row.maxWeightKg()==null||row.amount()==null||row.amount().signum()<0||row.maxWeightKg().multiply(BigDecimal.valueOf(2)).stripTrailingZeros().scale()>0||row.maxWeightKg().compareTo(HALF)<0||row.maxWeightKg().compareTo(MAX)>0||!keys.add(key))throw new BadRequestException("Invalid or duplicate delivery slab");}
        rates.deleteAllInBatch();rates.flush();
        return rates.saveAll(input.stream().map(r->new DeliveryRate(States.code(r.stateCode()),r.maxWeightKg().setScale(2),r.amount().setScale(2,RoundingMode.HALF_UP))).toList());
    }
}
