package com.astraval.ecommercebackend.modules.backoffice.pricing;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;
public interface PriceChangeNoticeRepository extends JpaRepository<PriceChangeNotice,Long> {  }
