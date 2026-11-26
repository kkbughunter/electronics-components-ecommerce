package com.astraval.ecommercebackend.modules.backoffice.company;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;
public interface DeliveryRateRepository extends JpaRepository<DeliveryRate,Long> {
    Optional<DeliveryRate> findByStateCodeAndMaxWeightKg(String stateCode,BigDecimal maxWeightKg);
    List<DeliveryRate> findAllByOrderByStateCodeAscMaxWeightKgAsc();
}
