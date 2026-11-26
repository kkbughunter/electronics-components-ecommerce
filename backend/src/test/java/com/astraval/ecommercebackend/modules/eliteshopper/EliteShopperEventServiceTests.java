package com.astraval.ecommercebackend.modules.eliteshopper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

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

    @Test
    void publishedEditRevalidatesOverlapAndDoesNotReplacePrizes() {
        var event=event(1L,EliteShopperEventStatus.PUBLISHED,"2027-07-01T00:00:00Z","2027-09-30T23:59:59Z");
        var other=event(2L,EliteShopperEventStatus.PUBLISHED,"2027-10-01T00:00:00Z","2027-12-31T23:59:59Z");
        var events=mock(EliteShopperEventRepository.class); var prizes=mock(EliteShopperPrizeRepository.class);
        when(events.lockById(1L)).thenReturn(java.util.Optional.of(event)); when(events.findAll()).thenReturn(List.of(event,other));
        var service=new EliteShopperEventService(events,prizes,mock(ProductRepository.class));
        var overlapping=new com.astraval.ecommercebackend.modules.eliteshopper.dto.EliteShopperAdminDtos.UpdateEventRequest(
                "Event","About",Instant.parse("2027-09-01T00:00:00Z"),Instant.parse("2027-11-01T00:00:00Z"),false,
                List.of(prize(1,"15000"),prize(2,"13000"),prize(3,"10000")));

        assertThrows(BadRequestException.class,()->service.update(1L,overlapping));
        verify(prizes,never()).deleteByEventId(anyLong());
    }

    @Test
    void prizeReplacementFlushesDeletesBeforeIdentityInserts() {
        var event=event(1L,EliteShopperEventStatus.DRAFT,"2026-07-01T00:00:00Z","2026-12-31T23:59:59Z");
        var events=mock(EliteShopperEventRepository.class); var prizes=mock(EliteShopperPrizeRepository.class); var products=mock(ProductRepository.class);
        when(events.lockById(1L)).thenReturn(java.util.Optional.of(event)); when(events.save(event)).thenReturn(event);
        var product=new com.astraval.ecommercebackend.modules.product.Product(); product.setIsActive(true);
        when(products.findById(anyLong())).thenReturn(java.util.Optional.of(product));
        var service=new EliteShopperEventService(events,prizes,products);

        service.update(1L,new com.astraval.ecommercebackend.modules.eliteshopper.dto.EliteShopperAdminDtos.UpdateEventRequest(
                "Event","About",event.getStartAt(),event.getEndAt(),false,List.of(prize(1,"15000"),prize(2,"13000"),prize(3,"10000"))));

        var order=inOrder(prizes); order.verify(prizes).deleteByEventId(1L); order.verify(prizes).flush(); order.verify(prizes,atLeastOnce()).save(any());
    }

    @Test
    void publishingRevalidatesThatAllLinkedPrizeProductsAreActive() {
        var event=event(1L,EliteShopperEventStatus.DRAFT,"2027-07-01T00:00:00Z","2027-12-31T23:59:59Z");
        var events=mock(EliteShopperEventRepository.class); var prizes=mock(EliteShopperPrizeRepository.class);
        when(events.lockById(1L)).thenReturn(java.util.Optional.of(event)); when(events.findAll()).thenReturn(List.of(event));
        var inactive=new com.astraval.ecommercebackend.modules.product.Product(); inactive.setIsActive(false);
        when(prizes.findByEventIdOrderByPositionAsc(1L)).thenReturn(java.util.stream.IntStream.rangeClosed(1,3).mapToObj(position->{var prize=new EliteShopperPrize();prize.setPosition(position);prize.setProduct(inactive);return prize;}).toList());
        var service=new EliteShopperEventService(events,prizes,mock(ProductRepository.class));

        assertThrows(BadRequestException.class,()->service.transition(1L,EliteShopperEventStatus.PUBLISHED));
        verify(events,never()).save(any());
    }

    private EliteShopperEvent event(long id,EliteShopperEventStatus status,String start,String end){var event=new EliteShopperEvent();event.setId(id);event.setName("Event");event.setSlug("event-"+id);event.setDescription("About");event.setStartAt(Instant.parse(start));event.setEndAt(Instant.parse(end));event.setStatus(status);return event;}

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
