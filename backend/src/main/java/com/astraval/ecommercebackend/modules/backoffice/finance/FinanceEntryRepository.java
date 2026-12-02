package com.astraval.ecommercebackend.modules.backoffice.finance;
import java.time.LocalDate;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;
public interface FinanceEntryRepository extends JpaRepository<FinanceEntry,Long> {
    Optional<FinanceEntry> findByRequestKey(String key);
    List<FinanceEntry> findByEntryDateBetweenOrderByEntryDateDescIdDesc(LocalDate from,LocalDate to);
}
