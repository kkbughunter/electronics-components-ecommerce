package com.astraval.ecommercebackend.modules.product;

import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import com.astraval.ecommercebackend.common.util.ApiResponse;
import com.astraval.ecommercebackend.common.util.ApiResponseFactory;
import com.astraval.ecommercebackend.modules.product.dto.ProductImportRow;

@RestController
@RequestMapping("/api/products")
@PreAuthorize("hasRole('SUPER_ADMIN')")
public class ProductTransferController {
    private final ProductTransferService transfer;
    public ProductTransferController(ProductTransferService transfer) { this.transfer = transfer; }

    public record ImportRequest(List<ProductImportRow> rows) {}

    @GetMapping("/export")
    public ResponseEntity<ApiResponse<List<ProductImportRow>>> exportProducts() {
        return ResponseEntity.ok(ApiResponseFactory.ok(transfer.exportProducts(), "Products exported successfully"));
    }

    @PostMapping("/import")
    public ResponseEntity<ApiResponse<ProductTransferService.ImportResult>> importProducts(@RequestBody ImportRequest request) {
        return ResponseEntity.ok(ApiResponseFactory.ok(transfer.importProducts(request.rows()), "Products imported successfully"));
    }
}
