package com.astraval.ecommercebackend.modules.product;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import java.math.BigDecimal;
import java.util.*;
import org.junit.jupiter.api.Test;
import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.common.exception.ResourceNotFoundException;

class ProductExternalOfferServiceTests {
    private final ProductRepository products=mock(ProductRepository.class);
    private final ProductExternalOfferRepository offers=mock(ProductExternalOfferRepository.class);
    private final ProductExternalOfferService service=new ProductExternalOfferService(products,offers);

    @Test void savesMultipleValidatedOffersForOneProduct() {
        when(products.existsById(7L)).thenReturn(true);
        when(offers.save(any())).thenAnswer(i->{var value=i.getArgument(0,ProductExternalOffer.class);value.setId(10L);return value;});
        var saved=service.save(7L,null,new ProductExternalOfferService.Input("Amazon","https://amazon.in/item",new BigDecimal("199.99"),"Prime",true));
        assertThat(saved.productId()).isEqualTo(7L);assertThat(saved.storeName()).isEqualTo("Amazon");assertThat(saved.price()).isEqualByComparingTo("199.99");
    }

    @Test void rejectsUnsafeUrlsAndInvalidPrices() {
        when(products.existsById(7L)).thenReturn(true);
        assertThatThrownBy(()->service.save(7L,null,new ProductExternalOfferService.Input("Bad","javascript:alert(1)",BigDecimal.ONE,null,true))).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(()->service.save(7L,null,new ProductExternalOfferService.Input("Bad","https://example.com",new BigDecimal("-1"),null,true))).isInstanceOf(BadRequestException.class);
    }

    @Test void updateCannotMoveAnOfferFromAnotherProduct() {
        when(products.existsById(7L)).thenReturn(true);
        var other=new ProductExternalOffer();other.setId(4L);other.setProductId(8L);
        when(offers.findById(4L)).thenReturn(Optional.of(other));
        assertThatThrownBy(()->service.save(7L,4L,new ProductExternalOfferService.Input("Store","https://example.com",BigDecimal.TEN,null,true))).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test void publicListContainsOnlyActiveOffersOrderedByPrice() {
        var product = new Product(); product.setProductId(7L); product.setIsActive(true);
        when(products.findById(7L)).thenReturn(Optional.of(product));
        service.publicOffers(7L);
        verify(offers).findByProductIdAndActiveTrueOrderByPriceAscIdAsc(7L);
    }

    @Test void publicListDoesNotExposeOffersForInactiveProducts() {
        var product = new Product(); product.setProductId(7L); product.setIsActive(false);
        when(products.findById(7L)).thenReturn(Optional.of(product));
        assertThatThrownBy(() -> service.publicOffers(7L)).isInstanceOf(ResourceNotFoundException.class);
        verifyNoInteractions(offers);
    }
}
