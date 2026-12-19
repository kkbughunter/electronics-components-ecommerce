export const SHIPPING_METHODS = [
  {
    value: "ST_PROFESSIONAL_COURIER",
    label: "ST Courier / Professional Courier",
  },
  {
    value: "ONLINE_COURIER",
    label: "Online Courier (e.g. Delhivery, XpressBees)",
  },
];

export const isShippingMethod = (value) =>
  SHIPPING_METHODS.some((option) => option.value === value);
