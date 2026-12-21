package com.astraval.ecommercebackend.modules.order;

/**
 * Courier an order is handed to, with the page where customers track it by AWB number.
 * Keep in step with frontend/src/core/utils/couriers.js.
 */
public enum Courier {
    ST_COURIER("ST Courier", "https://stcourier.com/track/shipment"),
    PROFESSIONAL_COURIER("Professional Courier", "https://trackcourier.io/professional-courier-tracking"),
    DELHIVERY("Delhivery", "https://www.delhivery.com/tracking"),
    XPRESSBEES("XpressBees", "https://www.xpressbees.com/shipment/tracking");

    private final String label;
    private final String trackingUrl;

    Courier(String label, String trackingUrl) {
        this.label = label;
        this.trackingUrl = trackingUrl;
    }

    public String label() {
        return label;
    }

    public String trackingUrl() {
        return trackingUrl;
    }
}
