package com.astraval.ecommercebackend.modules.backoffice.billing;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;
public interface InvoiceRepository extends JpaRepository<Invoice,Long> { Optional<Invoice> findByOrderId(Long orderId); }
