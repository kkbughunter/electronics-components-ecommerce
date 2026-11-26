const localDateTime = (value) => {
  if (!value) return "";
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};

export const emptyCouponForm = () => ({
  code: "", description: "", enabled: true, activeFrom: localDateTime(new Date()),
  activeUntil: "", minimumSubtotal: "0", globalUsageLimit: "", perCustomerUsageLimit: "",
});

export const couponToForm = (coupon) => ({
  code: coupon?.code || "", description: coupon?.description || "", enabled: coupon?.enabled !== false,
  activeFrom: localDateTime(coupon?.activeFrom), activeUntil: localDateTime(coupon?.activeUntil),
  minimumSubtotal: String(coupon?.minimumSubtotal ?? 0),
  globalUsageLimit: coupon?.globalUsageLimit == null ? "" : String(coupon.globalUsageLimit),
  perCustomerUsageLimit: coupon?.perCustomerUsageLimit == null ? "" : String(coupon.perCustomerUsageLimit),
});

export const couponToPayload = (form) => ({
  code: form.code.trim().toUpperCase(), description: form.description.trim() || null,
  enabled: !!form.enabled, activeFrom: new Date(form.activeFrom).toISOString(),
  activeUntil: new Date(form.activeUntil).toISOString(), minimumSubtotal: Number(form.minimumSubtotal || 0),
  globalUsageLimit: form.globalUsageLimit === "" ? null : Number(form.globalUsageLimit),
  perCustomerUsageLimit: form.perCustomerUsageLimit === "" ? null : Number(form.perCustomerUsageLimit),
});
