package com.astraval.ecommercebackend.modules.product;

import static org.mockito.Mockito.*;
import java.math.BigDecimal;
import java.util.*;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;
import com.astraval.ecommercebackend.modules.product.dto.*;

class ProductTransferLockOrderTests {
    @Test void locksWholeImportInAscendingOrderBeforeAnyUpdates() {
        var repository=mock(ProductRepository.class);
        var products=mock(ProductService.class);
        var validator=mock(Validator.class);
        when(validator.validate(any())).thenReturn(Set.of());
        when(repository.findForStockUpdate(anyLong())).thenReturn(Optional.of(new Product()));
        var product=new CreateProductRequest("Board",null,new BigDecimal("100"),new BigDecimal("100"),BigDecimal.ZERO,5,
            BigDecimal.ZERO,BigDecimal.ZERO,BigDecimal.ZERO,null,null,null,null);
        new ProductTransferService(repository,products,validator).importProducts(List.of(
            new ProductImportRow(2L,product,5),new ProductImportRow(1L,product,5)));
        var order=inOrder(repository,products);
        order.verify(repository).findForStockUpdate(1L);
        order.verify(repository).findForStockUpdate(2L);
        order.verify(products).updateProduct(eq(2L),any());
        order.verify(products).updateProduct(eq(1L),any());
    }
}
