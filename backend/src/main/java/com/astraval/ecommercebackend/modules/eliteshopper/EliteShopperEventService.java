package com.astraval.ecommercebackend.modules.eliteshopper;

import static com.astraval.ecommercebackend.modules.eliteshopper.dto.EliteShopperAdminDtos.*;

import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Isolation;

import com.astraval.ecommercebackend.common.exception.*;
import com.astraval.ecommercebackend.modules.product.*;

@Service
public class EliteShopperEventService {
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Kolkata");
    private final EliteShopperEventRepository events;
    private final EliteShopperPrizeRepository prizes;
    private final ProductRepository products;

    public EliteShopperEventService(EliteShopperEventRepository events, EliteShopperPrizeRepository prizes, ProductRepository products) {
        this.events = events; this.prizes = prizes; this.products = products;
    }

    @Transactional
    public EventResponse create(CreateEventRequest request) {
        validate(request.startAt(), request.endAt(), request.prizes());
        var event = new EliteShopperEvent();
        apply(event, request.name(), request.description(), request.startAt(), request.endAt(), request.showAmounts());
        event.setSlug(uniqueSlug(request.name()));
        event = events.save(event);
        replacePrizes(event, request.prizes());
        return response(event);
    }

    @Transactional(isolation = Isolation.SERIALIZABLE)
    public EventResponse update(long id, UpdateEventRequest request) {
        var event = locked(id);
        if (event.getStatus() == EliteShopperEventStatus.COMPLETED || event.getStatus() == EliteShopperEventStatus.CANCELLED)
            throw new BadRequestException("Completed or cancelled events cannot be edited");
        if (event.getStatus() == EliteShopperEventStatus.PUBLISHED && !event.getEndAt().isAfter(Instant.now()))
            throw new BadRequestException("Expired events cannot be edited");
        validate(request.startAt(), request.endAt(), request.prizes());
        apply(event, request.name(), request.description(), request.startAt(), request.endAt(), request.showAmounts());
        if (event.getStatus() == EliteShopperEventStatus.PUBLISHED) validatePublication(event);
        replacePrizes(event, request.prizes());
        return response(events.save(event));
    }

    @Transactional(isolation = Isolation.SERIALIZABLE)
    public EventResponse transition(long id, EliteShopperEventStatus target) {
        var event = locked(id); var current = event.getStatus();
        boolean valid = current == EliteShopperEventStatus.DRAFT && (target == EliteShopperEventStatus.PUBLISHED || target == EliteShopperEventStatus.CANCELLED)
                || current == EliteShopperEventStatus.PUBLISHED && (target == EliteShopperEventStatus.COMPLETED || target == EliteShopperEventStatus.CANCELLED);
        if (!valid) throw new BadRequestException("Invalid event status transition");
        if (target == EliteShopperEventStatus.PUBLISHED) { validatePublication(event); validateActivePrizeProducts(event); event.setPublishedAt(Instant.now()); }
        event.setStatus(target); return response(events.save(event));
    }

    @Transactional(readOnly = true) public List<EventResponse> listAdmin() { return events.findAllByOrderByStartAtDesc().stream().map(this::response).toList(); }
    @Transactional(readOnly = true) public EventResponse findAdmin(long id) { return response(events.findById(id).orElseThrow(() -> new ResourceNotFoundException("Elite Shopper event not found"))); }

    @Transactional
    public void completeExpired(Instant now) {
        events.findAll().stream().filter(e -> e.getStatus() == EliteShopperEventStatus.PUBLISHED && e.getEndAt().isBefore(now))
                .forEach(e -> e.setStatus(EliteShopperEventStatus.COMPLETED));
    }

    private void validate(Instant start, Instant end, List<PrizeInput> inputs) {
        if (start == null || end == null || !end.isAfter(start)) throw new BadRequestException("Event end must be after its start");
        if (inputs == null || inputs.size() != 3) throw new BadRequestException("Exactly three prizes are required");
        var sorted = inputs.stream().sorted(Comparator.comparingInt(PrizeInput::position)).toList();
        if (!sorted.stream().map(PrizeInput::position).toList().equals(List.of(1,2,3))) throw new BadRequestException("Prize positions must be 1, 2 and 3");
        BigDecimal a=sorted.get(0).qualifyingAmount(), b=sorted.get(1).qualifyingAmount(), c=sorted.get(2).qualifyingAmount();
        if (a == null || b == null || c == null || a.signum() <= 0 || b.signum() <= 0 || c.signum() <= 0 || a.compareTo(b) <= 0 || b.compareTo(c) <= 0)
            throw new BadRequestException("Prize thresholds must strictly decrease from first to third");
    }

    private void validatePublication(EliteShopperEvent event) {
        if(!event.getEndAt().isAfter(Instant.now())) throw new BadRequestException("Expired events cannot be published");
        var others = events.findAll().stream().filter(e -> !Objects.equals(e.getId(), event.getId()))
                .filter(e -> e.getStatus() == EliteShopperEventStatus.PUBLISHED || e.getStatus() == EliteShopperEventStatus.COMPLETED).toList();
        if (others.stream().anyMatch(e -> !event.getEndAt().isBefore(e.getStartAt()) && !event.getStartAt().isAfter(e.getEndAt())))
            throw new BadRequestException("Published Elite Shopper events cannot overlap");
        int year = event.getStartAt().atZone(BUSINESS_ZONE).getYear();
        if (others.stream().filter(e -> e.getStartAt().atZone(BUSINESS_ZONE).getYear() == year).count() >= 2)
            throw new BadRequestException("Only two Elite Shopper events may be published per year");
    }

    private void replacePrizes(EliteShopperEvent event, List<PrizeInput> inputs) {
        prizes.deleteByEventId(event.getId());
        prizes.flush();
        for (var input : inputs) {
            Product product = products.findById(input.productId()).filter(p -> Boolean.TRUE.equals(p.getIsActive()))
                    .orElseThrow(() -> new BadRequestException("Prize products must be active"));
            var prize = new EliteShopperPrize(); prize.setEvent(event); prize.setPosition(input.position());
            prize.setQualifyingAmount(input.qualifyingAmount()); prize.setPrizeText(input.prizeText().trim()); prize.setProduct(product); prizes.save(prize);
        }
    }

    private void validateActivePrizeProducts(EliteShopperEvent event) {
        var configured=prizes.findByEventIdOrderByPositionAsc(event.getId());
        if(configured.size()!=3||configured.stream().anyMatch(p->!Boolean.TRUE.equals(p.getProduct().getIsActive())))
            throw new BadRequestException("Elite Shopper requires three active prize products");
    }

    private void apply(EliteShopperEvent event, String name, String description, Instant start, Instant end, boolean show) {
        event.setName(name.trim()); event.setDescription(description.trim()); event.setStartAt(start); event.setEndAt(end); event.setShowAmounts(show);
    }
    private EliteShopperEvent locked(long id) { return events.lockById(id).orElseThrow(() -> new ResourceNotFoundException("Elite Shopper event not found")); }
    private String uniqueSlug(String name) { String base=name.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+","-").replaceAll("(^-|-$)",""); String slug=base; int n=2; while(events.findBySlug(slug).isPresent()) slug=base+"-"+n++; return slug; }
    private EventResponse response(EliteShopperEvent e) { return new EventResponse(e.getId(),e.getSlug(),e.getName(),e.getDescription(),e.getStartAt(),e.getEndAt(),e.getStatus(),e.isShowAmounts(),e.getPublishedAt(), prizes.findByEventIdOrderByPositionAsc(e.getId()).stream().map(p -> new PrizeResponse(p.getPosition(),p.getQualifyingAmount(),p.getPrizeText(),p.getProduct().getProductId(),p.getProduct().getName())).toList()); }
}
