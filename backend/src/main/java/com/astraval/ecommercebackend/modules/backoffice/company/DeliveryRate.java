package com.astraval.ecommercebackend.modules.backoffice.company;

import java.math.BigDecimal;
import jakarta.persistence.*;
import lombok.*;

@Entity @Table(name="delivery_rate", uniqueConstraints=@UniqueConstraint(columnNames={"state_code","max_weight_kg"}))
@Getter @Setter @NoArgsConstructor
public class DeliveryRate {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(name="state_code",nullable=false,length=2) private String stateCode;
    @Column(name="max_weight_kg",nullable=false,precision=4,scale=2) private BigDecimal maxWeightKg;
    @Column(nullable=false,precision=12,scale=2) private BigDecimal amount;
    public DeliveryRate(String stateCode,BigDecimal maxWeightKg,BigDecimal amount){this.stateCode=stateCode;this.maxWeightKg=maxWeightKg;this.amount=amount;}
}
