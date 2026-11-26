package com.astraval.ecommercebackend.modules.eliteshopper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.modules.eliteshopper.dto.EliteShopperAdminDtos.CreateEventRequest;
import com.astraval.ecommercebackend.modules.eliteshopper.dto.EliteShopperAdminDtos.PrizeInput;
import com.astraval.ecommercebackend.modules.product.ProductRepository;

class EliteShopperEventServiceTests {

    @Test
    void rejectsNonDescendingPrizeThresholds() {
        var service = service();
        var request = request(List.of(
                prize(1, "15000"),
                prize(2, "15000"),
                prize(3, "10000")));

        var error = assertThrows(BadRequestException.class, () -> service.create(request));

        assertEquals("Prize thresholds must strictly decrease from first to third", error.getMessage());
    }

    @Test
    void rejectsAnEndInstantThatIsNotAfterStart() {
        var service = service();
        var request = new CreateEventRequest("Elite Shopper-2026", "About", Instant.parse("2026-07-01T00:00:00Z"),
                Instant.parse("2026-07-01T00:00:00Z"), true,
                List.of(prize(1, "15000"), prize(2, "13000"), prize(3, "10000")));

        var error = assertThrows(BadRequestException.class, () -> service.create(request));

        assertEquals("Event end must be after its start", error.getMessage());
    }

    private EliteShopperEventService service() {
        return new EliteShopperEventService(
                mock(EliteShopperEventRepository.class),
                mock(EliteShopperPrizeRepository.class),
                mock(ProductRepository.class));
    }

    private CreateEventRequest request(List<PrizeInput> prizes) {
        return new CreateEventRequest("Elite Shopper-2026", "About", Instant.parse("2026-07-01T00:00:00Z"),
                Instant.parse("2026-12-31T23:59:59Z"), true, prizes);
    }

    private PrizeInput prize(int position, String amount) {
        return new PrizeInput(position, new BigDecimal(amount), "Prize " + position, (long) position);
    }
}
