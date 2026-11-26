package com.astraval.ecommercebackend.modules.coupon;

import static org.assertj.core.api.Assertions.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.modules.coupon.dto.CouponDtos.UpsertRequest;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:coupon-concurrency;MODE=PostgreSQL;DB_CLOSE_DELAY=-1;LOCK_TIMEOUT=15000",
    "spring.datasource.driver-class-name=org.h2.Driver", "spring.datasource.username=sa", "spring.datasource.password=",
    "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
    "spring.jpa.hibernate.ddl-auto=create-drop", "spring.sql.init.mode=never",
    "spring.jpa.defer-datasource-initialization=false", "r2.enabled=false",
    "jwt.secret=test-secret-key-test-secret-key-123456"
})
class CouponCheckoutConcurrencyTests {
    private static final Instant NOW = Instant.parse("2026-11-26T06:00:00Z");
    @Autowired CouponService service;
    @Autowired CouponUsageRepository usages;
    @Autowired FreeDeliveryCouponRepository coupons;

    @BeforeEach void cleanAndCreate() {
        usages.deleteAll(); coupons.deleteAll();
        service.create(new UpsertRequest("ONLY-ONE", null, true, NOW.minusSeconds(60), NOW.plusSeconds(3600),
                BigDecimal.ZERO, 1, 1), 1L);
    }

    @Test void concurrentFinalUseCreatesExactlyOneReservation() throws Exception {
        try (var executor = Executors.newFixedThreadPool(2)) {
            var gate = new CountDownLatch(1);
            List<Future<Boolean>> attempts = List.of(1L, 2L).stream().map(userId -> executor.submit(() -> {
                gate.await();
                try {
                    service.reserve("ONLY-ONE", userId, new BigDecimal("100"), new BigDecimal("50"),
                            UUID.randomUUID().toString(), NOW.plusSeconds(720), NOW);
                    return true;
                } catch (BadRequestException ex) { return false; }
            })).toList();
            gate.countDown();
            assertThat(attempts.get(0).get(30, TimeUnit.SECONDS) ^ attempts.get(1).get(30, TimeUnit.SECONDS)).isTrue();
        }
        var coupon = coupons.findByCodeIgnoreCase("ONLY-ONE").orElseThrow();
        assertThat(usages.countCommittedByCoupon(coupon.getCouponId(), NOW)).isEqualTo(1);
    }

    @Test void releasedReservationCanBeReusedAndRedemptionIsIdempotent() {
        service.reserve("ONLY-ONE", 1L, new BigDecimal("100"), new BigDecimal("50"),
                "checkout-one", NOW.plusSeconds(720), NOW);
        service.release("checkout-one", NOW.plusSeconds(1));
        service.reserve("ONLY-ONE", 2L, new BigDecimal("100"), new BigDecimal("50"),
                "checkout-two", NOW.plusSeconds(720), NOW.plusSeconds(2));

        service.redeem("checkout-two", 99L, NOW.plusSeconds(3));
        service.redeem("checkout-two", 99L, NOW.plusSeconds(4));

        assertThat(usages.findAll()).hasSize(2);
        assertThat(usages.findByCheckoutId("checkout-two").orElseThrow().getStatus())
                .isEqualTo(CouponUsageStatus.REDEEMED);
    }
}
