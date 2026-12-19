package com.astraval.ecommercebackend.modules.checkout;

/** Courier the customer chooses before checkout. Delivery charges are the same for both. */
public enum ShippingMethod {
    ST_PROFESSIONAL_COURIER("ST Courier / Professional Courier"),
    ONLINE_COURIER("Online Courier (Delhivery / XpressBees)");

    private final String label;

    ShippingMethod(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
