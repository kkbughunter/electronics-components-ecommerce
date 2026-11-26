package com.astraval.ecommercebackend.modules.backoffice;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;

import org.junit.jupiter.api.Test;

class BackofficePackageStructureTests {

    @Test
    void groupsBackofficeCodeByBusinessResponsibility() {
        assertPackageExists("api.BackofficeController");
        assertPackageExists("billing.InvoiceService");
        assertPackageExists("company.CompanyService");
        assertPackageExists("customer.BusinessCustomerService");
        assertPackageExists("inventory.InventoryService");
        assertPackageExists("pricing.PriceChangeNotifier");
        assertPackageExists("purchasing.PurchasingService");
        assertPackageExists("sales.BackofficeSalesService");
        assertPackageExists("vendor.VendorAnalyticsController");
    }

    private void assertPackageExists(String className) {
        assertDoesNotThrow(
                () -> Class.forName("com.astraval.ecommercebackend.modules.backoffice." + className),
                () -> "Missing backoffice module " + className);
    }
}
