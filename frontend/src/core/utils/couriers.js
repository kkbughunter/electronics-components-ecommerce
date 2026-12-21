// Couriers an order can be handed to, and the page where customers track it by AWB number.
// Keep in step with backend modules/order/Courier.java. shippingMethod is the checkout choice each one serves.
export const COURIERS = [
  { value: "ST_COURIER", label: "ST Courier", trackingUrl: "https://stcourier.com/track/shipment", shippingMethod: "ST_PROFESSIONAL_COURIER" },
  { value: "PROFESSIONAL_COURIER", label: "Professional Courier", trackingUrl: "https://trackcourier.io/professional-courier-tracking", shippingMethod: "ST_PROFESSIONAL_COURIER" },
  { value: "DELHIVERY", label: "Delhivery", trackingUrl: "https://www.delhivery.com/tracking", shippingMethod: "ONLINE_COURIER" },
  { value: "XPRESSBEES", label: "XpressBees", trackingUrl: "https://www.xpressbees.com/shipment/tracking", shippingMethod: "ONLINE_COURIER" },
];

export const courierFor = (value) => COURIERS.find((courier) => courier.value === value) || null;

/** The couriers the customer asked for at checkout come first. */
export const couriersForShippingMethod = (shippingMethod) =>
  [...COURIERS].sort((a, b) => Number(b.shippingMethod === shippingMethod) - Number(a.shippingMethod === shippingMethod));

/** "ST Courier or Professional Courier" for the checkout choice, or "" when there was none. */
export const requestedCouriers = (shippingMethod) =>
  COURIERS.filter((courier) => courier.shippingMethod === shippingMethod).map((courier) => courier.label).join(" or ");

/** AWB numbers are pasted from courier receipts: the server drops spaces and upper-cases letters too. */
export const normalizeAwbNumber = (value) => String(value ?? "").replace(/\s+/g, "").toUpperCase();

export const isValidAwbNumber = (value) => /^[A-Z0-9-]{4,40}$/.test(normalizeAwbNumber(value));
