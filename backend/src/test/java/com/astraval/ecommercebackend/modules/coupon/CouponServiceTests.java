package com.astraval.ecommercebackend.modules.coupon;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.modules.coupon.dto.CouponDtos.UpsertRequest;

class CouponServiceTests {
    private static final Instant NOW = Instant.parse("2026-11-26T06:00:00Z");
    private final FreeDeliveryCouponRepository coupons = mock(FreeDeliveryCouponRepository.class);
    private final CouponUsageRepository usages = mock(CouponUsageRepository.class);
    private final CouponService service = new CouponService(coupons, usages, Clock.fixed(NOW, ZoneOffset.UTC));

    @BeforeEach void saveAssignsId() {
        when(coupons.save(any())).thenAnswer(call -> {
            var coupon = call.<FreeDeliveryCoupon>getArgument(0);
            if (coupon.getCouponId() == null) coupon.setCouponId(11L);
            return coupon;
        });
    }

    @Test void createNormalizesCodeAndQuoteDiscountsOnlyDelivery() {
        var created = service.create(new UpsertRequest("  ship-free  ", "Launch offer", true,
                NOW.minusSeconds(60), NOW.plusSeconds(3600), new BigDecimal("500.00"), 100, 1), 7L);
        when(coupons.findByCodeIgnoreCase("SHIP-FREE")).thenReturn(Optional.of(created));

        var application = service.validateForQuote(" ship-free ", 21L, new BigDecimal("500.00"),
                new BigDecimal("75.00"), NOW);

        assertThat(created.getCode()).isEqualTo("SHIP-FREE");
        assertThat(created.getCreatedBy()).isEqualTo(7L);
        assertThat(application.couponId()).isEqualTo(11L);
        assertThat(application.code()).isEqualTo("SHIP-FREE");
        assertThat(application.originalDeliveryFee()).isEqualByComparingTo("75.00");
        assertThat(application.discountAmount()).isEqualByComparingTo("75.00");
    }

    @Test void quoteRejectsInactiveMinimumSubtotalAndZeroDeliveryWithoutUsage() {
        var coupon = coupon();
        when(coupons.findByCodeIgnoreCase("SHIP-FREE")).thenReturn(Optional.of(coupon));

        coupon.setEnabled(false);
        assertThatThrownBy(() -> service.validateForQuote("SHIP-FREE", 21L, new BigDecimal("999"),
                new BigDecimal("50"), NOW)).isInstanceOf(BadRequestException.class);
        coupon.setEnabled(true);
        assertThatThrownBy(() -> service.validateForQuote("SHIP-FREE", 21L, new BigDecimal("499.99"),
                new BigDecimal("50"), NOW)).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.validateForQuote("SHIP-FREE", 21L, new BigDecimal("500"),
                BigDecimal.ZERO, NOW)).isInstanceOf(BadRequestException.class);

        verifyNoInteractions(usages);
    }

    @Test void quoteRejectsGlobalAndPerCustomerExhaustion() {
        var coupon = coupon();
        when(coupons.findByCodeIgnoreCase("SHIP-FREE")).thenReturn(Optional.of(coupon));
        when(usages.countCommittedByCoupon(11L, NOW)).thenReturn(100L);

        assertThatThrownBy(() -> service.validateForQuote("SHIP-FREE", 21L, new BigDecimal("500"),
                new BigDecimal("50"), NOW)).isInstanceOf(BadRequestException.class)
                .hasMessageContaining("usage limit");

        when(usages.countCommittedByCoupon(11L, NOW)).thenReturn(2L);
        when(usages.countCommittedByCouponAndUser(11L, 21L, NOW)).thenReturn(1L);
        assertThatThrownBy(() -> service.validateForQuote("SHIP-FREE", 21L, new BigDecimal("500"),
                new BigDecimal("50"), NOW)).isInstanceOf(BadRequestException.class)
                .hasMessageContaining("already used");
    }

    @Test void updateKeepsCodeImmutableAndCannotLowerLimitBelowCommittedUsage() {
        var coupon = coupon();
        when(coupons.findById(11L)).thenReturn(Optional.of(coupon));
        when(usages.countCommittedByCoupon(11L, NOW)).thenReturn(3L);

        assertThatThrownBy(() -> service.update(11L, new UpsertRequest("DIFFERENT", null, true,
                NOW.minusSeconds(60), NOW.plusSeconds(3600), BigDecimal.ZERO, 10, 1), 7L))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("cannot be changed");
        assertThatThrownBy(() -> service.update(11L, new UpsertRequest("SHIP-FREE", null, true,
                NOW.minusSeconds(60), NOW.plusSeconds(3600), BigDecimal.ZERO, 2, 1), 7L))
                .isInstanceOf(BadRequestException.class).hasMessageContaining("active or redeemed");
    }

    private FreeDeliveryCoupon coupon() {
        var coupon = new FreeDeliveryCoupon();
        coupon.setCouponId(11L); coupon.setCode("SHIP-FREE"); coupon.setEnabled(true);
        coupon.setActiveFrom(NOW.minusSeconds(60)); coupon.setActiveUntil(NOW.plusSeconds(3600));
        coupon.setMinimumSubtotal(new BigDecimal("500.00")); coupon.setGlobalUsageLimit(100);
        coupon.setPerCustomerUsageLimit(1);
        return coupon;
    }
}
