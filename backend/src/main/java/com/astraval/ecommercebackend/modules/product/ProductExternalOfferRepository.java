package com.astraval.ecommercebackend.modules.product;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductExternalOfferRepository extends JpaRepository<ProductExternalOffer, Long> {
    List<ProductExternalOffer> findByProductIdOrderByPriceAscIdAsc(Long productId);
    List<ProductExternalOffer> findByProductIdAndActiveTrueOrderByPriceAscIdAsc(Long productId);
}
