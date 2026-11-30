package com.astraval.ecommercebackend.modules.backoffice.api;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
public final class BackofficeDtos {
    public record VendorInput(@NotBlank @Size(max=200) String name,@Size(max=200) String contactName,@Email String email,
        @Size(max=30) String phone,@Size(max=1000) String address,String stateCode,@Size(max=15) String gstin,boolean active) {}
    public record VendorPriceInput(@NotNull Long productId,@Size(max=200) String vendorProductName,@NotBlank @Size(max=20) String unit,
        @Min(1) int piecesPerUnit,@NotNull @DecimalMin("0.00") @Digits(integer=10,fraction=2) BigDecimal unitPrice,boolean active) {}
    public record PoLine(@NotNull Long productId,@Min(1) int quantity,@NotBlank @Size(max=20) String unit,@Min(1) int piecesPerUnit,
        @NotNull @DecimalMin("0.00") @Digits(integer=10,fraction=2) BigDecimal unitPrice) {}
    public record PoInput(@NotNull Long vendorId,LocalDate expectedDate,@Size(max=1000) String notes,
        @NotEmpty @Size(max=200) List<@Valid PoLine> items) {}
    public record PlacePurchaseInput(@NotNull @Valid PoInput order,
        @NotNull @DecimalMin("0.00") @Digits(integer=10,fraction=2) BigDecimal deliveryPrice,
        boolean markReceived,@NotBlank @Size(max=80) String requestKey,Long version) {}
    public record ReceiveLine(@NotNull Long purchaseOrderItemId,@NotNull Long productId,@Min(1) int quantity,
        @NotBlank @Size(max=20) String unit,@Min(1) int piecesPerUnit,@Min(1) int fulfilledOrderedPieces,
        @NotNull @DecimalMin("0.00") @Digits(integer=10,fraction=2) BigDecimal unitPrice) {}
    public record ReceiveInput(@NotBlank @Size(max=80) String requestKey,@NotNull Long version,@Size(max=1000) String note,
        @Size(max=100) String supplierBillNumber,boolean closeRemaining,@NotEmpty @Size(max=200) List<@Valid ReceiveLine> items) {}
    public record CustomerInput(@NotBlank @Size(max=100) String firstName,@Size(max=100) String lastName,
        @NotBlank String customerType,@Size(max=200) String businessName,@Email String email,@NotBlank @Size(max=30) String phone,
        @NotBlank @Size(max=1000) String address,@NotBlank String stateCode,@Size(max=15) String gstin,boolean active) {}
    public record SaleLine(@NotNull Long productId,@Min(1) int quantity,@NotNull @DecimalMin("0.00") @Digits(integer=8,fraction=2) BigDecimal unitPrice) {}
    public record SaleInput(@NotBlank @Size(max=80) String requestKey,@NotNull Long customerId,
        @NotEmpty @Size(max=200) List<@Valid SaleLine> items,@DecimalMin("0.00") @Digits(integer=10,fraction=2) BigDecimal discount,
        @Size(max=1000) String priceChangeReason,String placeOfSupply,@Size(max=1000) String deliveryAddress) {}
    public record ProductMetadata(@Size(max=8) String hsnCode,@NotBlank @Size(max=20) String baseUnit) {}
    private BackofficeDtos() {}
}
