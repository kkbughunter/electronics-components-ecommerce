package com.astraval.ecommercebackend.modules.backoffice.finance;

import com.astraval.ecommercebackend.modules.backoffice.inventory.InventoryService;
import com.astraval.ecommercebackend.common.util.*;
import java.time.*;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.access.prepost.PreAuthorize;

@RestController @RequestMapping("/api/admin/finance") @PreAuthorize("hasRole('SUPER_ADMIN')")
public class FinanceController {
    private final FinanceService finance;
    private final InventoryService inventory;
    private final SecurityUtil security;
    public FinanceController(FinanceService finance,InventoryService inventory,SecurityUtil security){this.finance=finance;this.inventory=inventory;this.security=security;}
    private <T> ApiResponse<T> ok(T data){return ApiResponseFactory.ok(data,"Success");}
    @GetMapping public Object report(@RequestParam(required=false) LocalDate from,@RequestParam(required=false) LocalDate to) {
        var end=to==null?LocalDate.now(ZoneId.of("Asia/Kolkata")):to;
        return ok(finance.report(from==null?end.withDayOfMonth(1):from,end));
    }
    @PostMapping("/entries") public Object create(@RequestBody FinanceService.EntryInput input){return ok(finance.create(input));}
    public record VoidInput(String reason) {}
    @PostMapping("/entries/{id}/void") public Object voidEntry(@PathVariable Long id,@RequestBody VoidInput input){return ok(finance.voidEntry(id,input.reason()));}
    public record OpeningInput(int expectedQuantity,List<InventoryService.OpeningBatch> batches,String reason) {}
    @PutMapping("/opening-batches/{productId}") public Object opening(@PathVariable Long productId,@RequestBody OpeningInput input) {
        return ok(inventory.openingBatches(productId,input.expectedQuantity(),input.batches(),input.reason(),Long.valueOf(security.getCurrentSub())));
    }
}
