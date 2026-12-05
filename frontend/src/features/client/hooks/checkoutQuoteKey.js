export const checkoutQuoteKey = (productIds, cartItems = []) => {
  const quantities = new Map(cartItems.map((item) => [Number(item.productId), Number(item.quantity)]));
  return [...productIds]
    .sort((a, b) => a - b)
    .map((productId) => `${productId}:${quantities.get(Number(productId)) ?? ""}`)
    .join(",");
};
