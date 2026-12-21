package com.astraval.ecommercebackend.modules.backoffice.company;

import java.math.*;
import java.util.*;
import org.springframework.context.event.ContextRefreshedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.astraval.ecommercebackend.common.exception.BadRequestException;

/**
 * Fixed delivery charges: a standard charge for every order, overridden per shipping state
 * (out of the box Tamil Nadu pays 65 and every other state 85). Cart size and weight do not change the price.
 */
@Service
public class DeliveryPricingService {
    public static final BigDecimal STANDARD_CHARGE=new BigDecimal("85.00");
    public static final String TAMIL_NADU="33";
    public static final BigDecimal TAMIL_NADU_CHARGE=new BigDecimal("65.00");
    public static final BigDecimal MAX_ORDER_WEIGHT_KG=new BigDecimal("3.00");
    private static final BigDecimal ZERO=new BigDecimal("0.00"), MAX_CHARGE=new BigDecimal("99999.99"), WEIGHT_CEILING=new BigDecimal("1000");

    public record StateCharge(String stateCode,String stateName,BigDecimal amount) {}
    /** What the super admin edits. stateName is filled in on output and ignored on input. */
    public record Settings(BigDecimal defaultCharge,BigDecimal maxOrderWeightKg,List<StateCharge> stateCharges) {}

    private final DeliverySettingRepository settings;
    public DeliveryPricingService(DeliverySettingRepository settings){this.settings=settings;}

    @EventListener(ContextRefreshedEvent.class) @Transactional
    public void initialize(){
        if(!settings.existsById(DeliverySetting.ID))settings.save(defaults());
    }

    /** Delivery charge for a cart going to {@code state} (a GST code or a state name); no weight check. */
    public BigDecimal charge(String state,int items){
        return items<=0?ZERO:charge(current(),state);
    }

    /** Delivery charge for a checkout; rejects carts heavier than the configured limit. */
    public BigDecimal calculate(String state,BigDecimal weightKg,int items){
        if(items<=0)return ZERO;
        BigDecimal weight=weightKg==null?BigDecimal.ZERO:weightKg;
        if(weight.signum()<0)throw new BadRequestException("Delivery weight cannot be negative");
        var setting=current();
        if(weight.compareTo(setting.getMaxOrderWeightKg())>0)
            throw new BadRequestException("Orders above "+plain(setting.getMaxOrderWeightKg())+" kg cannot be delivered in one checkout. Split your cart into smaller orders.");
        return charge(setting,state);
    }

    /** The charge for states without their own price, as advertised in the product feed. */
    public BigDecimal standardCharge(){return current().getDefaultCharge().setScale(2,RoundingMode.HALF_UP);}

    public Settings get(){return view(current());}

    @Transactional
    public Settings update(Settings input){
        if(input==null)throw new BadRequestException("Delivery settings are required");
        BigDecimal standard=money(input.defaultCharge(),"Enter a standard delivery charge between 0 and "+MAX_CHARGE.toPlainString());
        BigDecimal weight=input.maxOrderWeightKg()==null?null:input.maxOrderWeightKg().setScale(2,RoundingMode.HALF_UP);
        if(weight==null||weight.signum()<=0||weight.compareTo(WEIGHT_CEILING)>0)
            throw new BadRequestException("Enter a maximum order weight above 0 kg and up to "+WEIGHT_CEILING+" kg");
        Map<String,BigDecimal> byState=new HashMap<>();
        for(var row:Optional.ofNullable(input.stateCharges()).orElse(List.of())){
            String code=row==null?null:States.code(row.stateCode());
            if(code==null)throw new BadRequestException("Choose a valid state for each state charge");
            String name=States.ALL.get(code);
            if(byState.put(code,money(row.amount(),"Enter a delivery charge between 0 and "+MAX_CHARGE.toPlainString()+" for "+name))!=null)
                throw new BadRequestException(name+" is listed more than once");
        }
        var setting=settings.findById(DeliverySetting.ID).orElseGet(DeliverySetting::new);
        setting.setDefaultCharge(standard);
        setting.setMaxOrderWeightKg(weight);
        setting.getStateCharges().clear();
        setting.getStateCharges().putAll(byState);
        return view(settings.save(setting));
    }

    private static BigDecimal charge(DeliverySetting setting,String state){
        String code=States.code(state);
        BigDecimal amount=code==null?null:setting.getStateCharges().get(code);
        return (amount==null?setting.getDefaultCharge():amount).setScale(2,RoundingMode.HALF_UP);
    }
    private DeliverySetting current(){return settings.findById(DeliverySetting.ID).orElseGet(DeliveryPricingService::defaults);}
    private static DeliverySetting defaults(){
        var setting=new DeliverySetting();
        setting.setDefaultCharge(STANDARD_CHARGE);
        setting.setMaxOrderWeightKg(MAX_ORDER_WEIGHT_KG);
        setting.getStateCharges().put(TAMIL_NADU,TAMIL_NADU_CHARGE);
        return setting;
    }
    private static Settings view(DeliverySetting setting){
        var rows=setting.getStateCharges().entrySet().stream()
                .map(e->new StateCharge(e.getKey(),States.ALL.getOrDefault(e.getKey(),e.getKey()),e.getValue().setScale(2,RoundingMode.HALF_UP)))
                .sorted(Comparator.comparing(StateCharge::stateName)).toList();
        return new Settings(setting.getDefaultCharge().setScale(2,RoundingMode.HALF_UP),setting.getMaxOrderWeightKg().setScale(2,RoundingMode.HALF_UP),rows);
    }
    private static BigDecimal money(BigDecimal value,String message){
        if(value==null||value.signum()<0||value.compareTo(MAX_CHARGE)>0)throw new BadRequestException(message);
        return value.setScale(2,RoundingMode.HALF_UP);
    }
    private static String plain(BigDecimal value){return value.stripTrailingZeros().toPlainString();}
}
