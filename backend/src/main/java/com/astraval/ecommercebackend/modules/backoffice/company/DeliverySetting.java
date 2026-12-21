package com.astraval.ecommercebackend.modules.backoffice.company;

import java.math.BigDecimal;
import java.util.*;
import jakarta.persistence.*;
import lombok.*;

/**
 * Flat delivery pricing (single row): every order pays its shipping state's charge, or the standard charge
 * when that state has none of its own. Weight does not change the price; it only caps one checkout.
 */
@Entity @Table(name="delivery_setting")
@Getter @Setter @NoArgsConstructor
public class DeliverySetting {
    public static final Long ID = 1L;
    @Id private Long id = ID;
    @Column(name="default_charge",nullable=false,precision=12,scale=2) private BigDecimal defaultCharge;
    @Column(name="max_order_weight_kg",nullable=false,precision=6,scale=2) private BigDecimal maxOrderWeightKg;
    /** GST state code -> charge for orders shipped to that state. */
    @ElementCollection(fetch=FetchType.EAGER)
    @CollectionTable(name="delivery_state_charge",joinColumns=@JoinColumn(name="setting_id"))
    @MapKeyColumn(name="state_code",length=2)
    @Column(name="amount",nullable=false,precision=12,scale=2)
    private Map<String,BigDecimal> stateCharges = new HashMap<>();
}
