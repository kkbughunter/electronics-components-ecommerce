package com.astraval.ecommercebackend.modules.product;

import java.util.TreeSet;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.astraval.ecommercebackend.common.exception.BadRequestException;
import com.astraval.ecommercebackend.common.exception.ResourceNotFoundException;
import com.astraval.ecommercebackend.modules.product.dto.CreateProductRequest;
import com.astraval.ecommercebackend.modules.product.dto.ProductImportRow;
import com.astraval.ecommercebackend.modules.product.dto.UpdateProductRequest;
import jakarta.validation.Validator;

@Service
public class ProductTransferService {
    private final ProductRepository repository;
    private final ProductService products;
    private final Validator validator;

    public ProductTransferService(ProductRepository repository, ProductService products, Validator validator) {
        this.repository = repository;
        this.products = products;
        this.validator = validator;
    }

    public record ImportResult(int created, int updated) {}

    @Transactional(readOnly = true)
    public List<ProductImportRow> exportProducts() {
        return repository.findAll(Sort.by("productId")).stream().map(product -> new ProductImportRow(product.getProductId(),
                new CreateProductRequest(product.getName(), product.getDescription(), product.getPrice(), product.getMaxPrice(),
                        product.getGstPercentage(), product.getStockQuantity(), product.getWidthCm(), product.getHeightCm(),
                        product.getWeightKg(), product.getMainImageUploadId(), product.getProductTag(),
                        product.getCategory() == null ? null : product.getCategory().getCategoryId(), product.getIsActive()), product.getStockQuantity()))
                .toList();
    }

    @Transactional
    public ImportResult importProducts(List<ProductImportRow> rows) {
        if (rows == null || rows.isEmpty() || rows.size() > 500) {
            throw new BadRequestException("Import between 1 and 500 products per file");
        }
        var ids = new TreeSet<Long>();
        // Validate the complete file before making any changes.
        for (int index = 0; index < rows.size(); index++) {
            var row = rows.get(index);
            if (row == null || row.product() == null) throw invalid(index, "Product data is required");
            if (row.productId() != null) {
                if (row.productId() < 1) throw invalid(index, "Product ID must be positive");
                if (!ids.add(row.productId())) throw invalid(index, "Duplicate product ID " + row.productId());
            }
            var data = row.product();
            Object validated = row.productId() == null ? data : new UpdateProductRequest(data.name(), data.description(), data.price(),
                    data.maxPrice(), data.gstPercentage(), data.stockQuantity(), data.widthCm(), data.heightCm(),
                    data.weightKg(), data.mainImageUploadId(), data.productTag(), data.categoryId(), row.expectedStockQuantity());
            var violations = validator.validate(validated);
            if (!violations.isEmpty()) throw invalid(index, violations.stream()
                    .map(value -> value.getPropertyPath() + ": " + value.getMessage()).sorted().collect(Collectors.joining("; ")));
        }
        // Take every existing-product lock in the same order as checkout and receiving.
        // Keep CSV row order below for error reporting and user-visible processing order.
        for (Long id : ids) {
            if (repository.findForStockUpdate(id).isEmpty()) {
                int index = 0;
                while (!id.equals(rows.get(index).productId())) index++;
                throw invalid(index, "Product not found");
            }
        }
        int created = 0, updated = 0;
        for (int index = 0; index < rows.size(); index++) {
            var row = rows.get(index);
            var data = row.product();
            try {
                if (row.productId() == null) {
                    products.createProduct(data);
                    created++;
                } else {
                    products.updateProduct(row.productId(), new UpdateProductRequest(data.name(), data.description(), data.price(),
                            data.maxPrice(), data.gstPercentage(), data.stockQuantity(), data.widthCm(), data.heightCm(),
                            data.weightKg(), data.mainImageUploadId(), data.productTag(), data.categoryId(), row.expectedStockQuantity()));
                    if (data.isActive() != null) {
                        if (data.isActive()) {
                            if (!Boolean.TRUE.equals(repository.findById(row.productId()).orElseThrow().getIsActive())) products.activateProduct(row.productId());
                        } else products.deactivateProduct(row.productId());
                    }
                    updated++;
                }
            } catch (BadRequestException | ResourceNotFoundException ex) {
                throw invalid(index, ex.getMessage());
            }
        }
        repository.flush();
        return new ImportResult(created, updated);
    }

    private BadRequestException invalid(int index, String message) {
        return new BadRequestException("CSV row " + (index + 2) + ": " + message + ". No products were imported.");
    }
}
