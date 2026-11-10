const STOREFRONT_LISTING_LOCATION = /^\/(?:client(?=[?#]|$)|(?=[?#]|$))/;

export const getProductListingDestination = ({
  isAdmin,
  isCustomer,
  productListLocation,
}) => {
  if (isAdmin) return "/admin/products";

  if (
    typeof productListLocation === "string" &&
    STOREFRONT_LISTING_LOCATION.test(productListLocation)
  ) {
    return productListLocation;
  }

  return isCustomer ? "/client#products" : "/#products";
};
