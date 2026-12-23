export const ADDRESS_TYPE_LABELS = {
  billingAddress: "Billing address",
  shippingAddress: "Shipping address",
};

export const isValidIndianState = (state, states) =>
  Boolean(state) && Array.isArray(states) && states.includes(state);

/**
 * Default addresses whose saved state is not a real state of India (old free-typed values).
 * Returns [] until the state list has loaded, so a failed lookup never blocks the customer.
 */
export const findAddressesNeedingState = (profile, states) => {
  if (!profile || !Array.isArray(states) || states.length === 0) return [];
  return Object.keys(ADDRESS_TYPE_LABELS).filter(
    (type) => profile[type] && !isValidIndianState(profile[type].state, states),
  );
};

const ADDRESS_FIELDS = [
  "addressId",
  "fullName",
  "phoneNumber",
  "line1",
  "line2",
  "landmark",
  "city",
  "district",
  "state",
  "postalCode",
];

/** Request body for one address: only the fields the API accepts, with the fixed country. */
export const toAddressRequest = (address) => {
  const body = { country: "India" };
  ADDRESS_FIELDS.forEach((field) => {
    body[field] = address?.[field] ?? null;
  });
  body.addressId = address?.addressId || null;
  return body;
};
