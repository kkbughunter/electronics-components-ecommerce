package com.astraval.ecommercebackend.modules.eliteshopper;

import static com.astraval.ecommercebackend.common.util.ApiResponseFactory.*;
import static com.astraval.ecommercebackend.modules.eliteshopper.dto.EliteShopperAdminDtos.*;
import jakarta.validation.Valid;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import com.astraval.ecommercebackend.common.util.ApiResponse;

@RestController
@RequestMapping("/api/admin/elite-shopper/events")
@PreAuthorize("hasRole('SUPER_ADMIN')")
public class EliteShopperAdminController {
    private final EliteShopperEventService events; private final EliteShopperQueryService query; private final EliteShopperReconciliationService reconciliation;
    public EliteShopperAdminController(EliteShopperEventService events,EliteShopperQueryService query,EliteShopperReconciliationService reconciliation){this.events=events;this.query=query;this.reconciliation=reconciliation;}
    @GetMapping public ResponseEntity<ApiResponse<?>> list(){return ResponseEntity.ok(ok(events.listAdmin(),"Events fetched"));}
    @GetMapping("/{id}") public ResponseEntity<ApiResponse<?>> get(@PathVariable long id){var event=events.findAdmin(id);return ResponseEntity.ok(ok(query.get(event.slug(),null,true),"Event fetched"));}
    @PostMapping public ResponseEntity<ApiResponse<?>> create(@Valid @RequestBody CreateEventRequest request){return ResponseEntity.status(HttpStatus.CREATED).body(created(events.create(request),"Event created"));}
    @PutMapping("/{id}") public ResponseEntity<ApiResponse<?>> update(@PathVariable long id,@Valid @RequestBody UpdateEventRequest request){var response=events.update(id,request);if(response.status()!=EliteShopperEventStatus.DRAFT)reconciliation.reconcile(id);return ResponseEntity.ok(ok(response,"Event updated"));}
    @PostMapping("/{id}/status/{status}") public ResponseEntity<ApiResponse<?>> transition(@PathVariable long id,@PathVariable EliteShopperEventStatus status){var response=events.transition(id,status);if(status==EliteShopperEventStatus.PUBLISHED||status==EliteShopperEventStatus.COMPLETED)reconciliation.reconcile(id);return ResponseEntity.ok(ok(response,"Event status updated"));}
}
