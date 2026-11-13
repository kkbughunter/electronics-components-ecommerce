package com.astraval.ecommercebackend.modules.backoffice;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;
public interface VendorRepository extends JpaRepository<Vendor,Long> {  }
