package com.astraval.ecommercebackend.modules.cart;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import com.astraval.ecommercebackend.common.util.SecurityUtil;
import com.astraval.ecommercebackend.modules.cart.dto.CheckoutCartRequest;
import com.astraval.ecommercebackend.modules.checkout.ShippingMethod;
import com.astraval.ecommercebackend.modules.order.OrderService;
import com.astraval.ecommercebackend.modules.order.dto.OrderDetailResponse;
import com.astraval.ecommercebackend.modules.payment.*;
import com.astraval.ecommercebackend.modules.product.Product;

class CartCheckoutTests {
    @Test void openingPaymentMustKeepCartAndMustNotPlaceAnOrder() {
        var carts = mock(CartRepository.class);
        var security = mock(SecurityUtil.class);
        when(security.getCurrentSub()).thenReturn("1");
        var cart = new Cart();
        var product = new Product(); product.setProductId(7L);
        var item = new CartItem(); item.setProduct(product); item.setQuantity(2); item.setCart(cart);
        cart.getItems().add(item);
        when(carts.findForUpdate(1L)).thenReturn(Optional.of(cart));
        var checkouts = mock(com.astraval.ecommercebackend.modules.checkout.CheckoutService.class);
        var service = new CartService(carts, null, null, security, checkouts, null, null, null, null);
        service.checkout(new CheckoutCartRequest(List.of(7L), PaymentGateway.RAZORPAY, null, ShippingMethod.ST_PROFESSIONAL_COURIER));
        assertThat(cart.getItems()).containsExactly(item);
        verify(checkouts).start(cart, List.of(item), PaymentGateway.RAZORPAY, null, ShippingMethod.ST_PROFESSIONAL_COURIER);
        verify(carts, never()).save(any());
    }

    @Test
    void comingSoonProductCannotBeCheckedOut() {
        var carts = mock(com.astraval.ecommercebackend.modules.cart.CartRepository.class);
        var security = mock(SecurityUtil.class);
        when(security.getCurrentSub()).thenReturn("1");
        var cart = new Cart();
        var product = new Product(); product.setProductId(7L); product.setName("Villpo Lamp (Red)"); product.setComingSoon(true);
        var item = new CartItem(); item.setProduct(product); item.setQuantity(1); item.setCart(cart);
        cart.getItems().add(item);
        when(carts.findForUpdate(1L)).thenReturn(Optional.of(cart));
        var checkouts = mock(com.astraval.ecommercebackend.modules.checkout.CheckoutService.class);
        var service = new CartService(carts, null, null, security, checkouts, null, null, null, null);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.checkout(
                new CheckoutCartRequest(List.of(7L), PaymentGateway.RAZORPAY, null, ShippingMethod.ONLINE_COURIER)))
                .hasMessageContaining("coming soon");
        verify(checkouts, never()).start(any(), any(), any(), any(), any());
    }
}
