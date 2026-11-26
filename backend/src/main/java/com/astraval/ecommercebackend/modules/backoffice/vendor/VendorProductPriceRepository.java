package com.astraval.ecommercebackend.modules.backoffice.vendor;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;
public interface VendorProductPriceRepository extends JpaRepository<VendorProductPrice,Long> { List<VendorProductPrice> findByProductIdAndActiveTrue(Long productId); List<VendorProductPrice> findByVendorIdOrderByIdAsc(Long id); Optional<VendorProductPrice> findByVendorIdAndProductId(Long vendorId, Long productId); }
