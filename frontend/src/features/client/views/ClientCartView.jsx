import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { productPath } from "../../../core/utils/slug";
import { selectedCartIds } from "../../innovation/model";
import StoreFooter from "../components/StoreFooter";
import ClientTopNav from "../components/ClientTopNav";
import useCart from "../hooks/useCart";
import usePaymentGateways from "../hooks/usePaymentGateways";
import PaymentGatewaySelector from "../components/PaymentGatewaySelector";
import ShippingMethodSelector from "../components/ShippingMethodSelector";
import ProductImage from "../components/ProductImage";
import LowStockNotice from "../components/LowStockNotice";
import StoreIcon from "../components/StoreIcon";
import useCheckoutQuote from "../hooks/useCheckoutQuote";
import { normalizeCouponCode } from "../utils/couponCode";

const formatMoney = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const ClientCartView = () => {
  const paymentOptions = usePaymentGateways();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const buyNowId = searchParams.get("buyNow");
  const {
    cart,
    isLoadingCart,
    isMutatingCart,
    error,
    success,
    itemErrors,
    updateQuantity,
    removeFromCart,
    clearCart,
    checkout,
  } = useCart();
  const [excludedProductIds, setExcludedProductIds] = useState([]);
  const [localQuantities, setLocalQuantities] = useState({});
  const [couponInput, setCouponInput] = useState("");
  const [appliedCouponCode, setAppliedCouponCode] = useState("");
  const [shippingMethod, setShippingMethod] = useState("");
  const showAddressSetupError = (error || "")
    .toLowerCase()
    .includes(
      "please set default shipping and billing addresses in your profile",
    );
  const showPhoneSetupError = (error || "")
    .toLowerCase()
    .includes("please set a phone number in your profile");
  const isInsufficientStockError = (error || "")
    .toLowerCase()
    .includes("insufficient stock for product");
  const showGlobalError =
    !!error && !showAddressSetupError && !showPhoneSetupError && !isInsufficientStockError;

  const allProductIds = useMemo(
    () => (cart?.items || []).map((item) => item.productId).filter(Boolean),
    [cart?.items],
  );
  const selectedProductIds = selectedCartIds(allProductIds, excludedProductIds, buyNowId);
  const hasSelectedStockShortage = (cart?.items || []).some(item =>
    selectedProductIds.includes(item.productId) &&
    Number(localQuantities[item.productId] ?? item.quantity) > Number(item.availableStock),
  );
  const exitBuyNow = () => {
    if (!buyNowId) return;
    setExcludedProductIds(allProductIds.filter(id => String(id) !== buyNowId));
    setSearchParams({}, { replace: true });
  };
  const isAllSelected =
    allProductIds.length > 0 &&
    selectedProductIds.length === allProductIds.length;
  const checkoutQuote = useCheckoutQuote(
    selectedProductIds,
    paymentOptions.selectedGateway,
    appliedCouponCode,
    cart?.items,
  );
  const summary = checkoutQuote.quote || {
    totalItems: 0,
    subtotalAmount: 0,
    shippingFee: 0,
    taxAmount: 0,
    paymentFeeAmount: 0,
    paymentFeeGstAmount: 0,
    discountAmount: 0,
    totalAmount: 0,
  };
  const feePercentage = Number(
    checkoutQuote.quote?.paymentFeePercentage ??
      paymentOptions.selectedFeePercentage ??
      0,
  );
  const feeLabel = "Payment Provider Commission";
  const formattedFeePercentage = Number.isInteger(feePercentage)
    ? String(feePercentage)
    : feePercentage.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");

  const changeQuantity = async (productId, quantity) => {
    await updateQuantity(productId, quantity);
    setLocalQuantities((previous) => {
      const next = { ...previous };
      delete next[productId];
      return next;
    });
  };

  return (
      <main className="storefront flex min-h-screen flex-col">
          <ClientTopNav title="Your Cart" cartCount={cart?.totalItems || 0} />

          <section
              id="main-content"
              tabIndex="-1"
              className="store-container store-page-content"
          >
              <div className="store-page-heading">
                  <p className="store-eyebrow">YOUR VILLPO</p>
                  <h1>Your project, in the bag.</h1>
                  <p>
                      Review your components and get ready for your next build.
                  </p>
              </div>
              {showAddressSetupError ? (
                  <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
                      <p className="text-base font-semibold text-amber-800">
                          Please set default shipping and billing addresses in
                          your profile before placing an order.
                      </p>
                      <p className="mt-1 text-sm text-amber-700">
                          Update your address details in My Account, then return
                          to checkout.
                      </p>
                      <button
                          type="button"
                          onClick={() => navigate("/client/account")}
                          className="mt-3 h-10 rounded-lg bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700"
                      >
                          Go To My Account
                      </button>
                  </div>
              ) : null}
              {showPhoneSetupError ? (
                  <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
                      <p className="text-base font-semibold text-amber-800">
                          Add a WhatsApp or phone number before checkout.
                      </p>
                      <p className="mt-1 text-sm text-amber-700">
                          We need a contact number for delivery updates. Save it
                          in your account details, then return to your cart.
                      </p>
                      <button
                          type="button"
                          onClick={() => navigate("/client/account")}
                          className="mt-3 h-10 rounded-lg bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700"
                      >
                          Add phone number
                      </button>
                  </div>
              ) : null}
              {showGlobalError && (
                  <p className="mb-3 text-sm text-red-600">{error}</p>
              )}
              {success && (
                  <p className="mb-3 text-sm text-emerald-600">{success}</p>
              )}
              {buyNowId && <p className="mb-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">Only your selected gadget is included in this checkout. Other cart items are saved. <button className="underline" onClick={exitBuyNow}>Choose other items</button></p>}
              {isLoadingCart ? (
                  <p className="text-sm text-slate-500">Loading cart...</p>
              ) : (
                  <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
                      <article className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
                          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                              <h2 className="text-lg font-semibold text-slate-900">
                                  Cart Items
                              </h2>
                              {!!allProductIds.length && (
                                  <button
                                      type="button"
                                      onClick={() => {
                                          if (buyNowId) setSearchParams({}, { replace: true });
                                          setExcludedProductIds(
                                              isAllSelected
                                                  ? allProductIds
                                                  : [],
                                          );
                                      }}
                                      className="h-8 rounded-md border border-slate-300 px-2 text-xs font-semibold text-slate-700"
                                  >
                                      {isAllSelected
                                          ? "Unselect All"
                                          : "Select All"}
                                  </button>
                              )}
                          </div>
                          {cart?.items?.length ? (
                              <div className="space-y-3">
                                  {cart.items.map((item) => (
                                      <div
                                          key={item.productId}
                                          className={`store-cart-item ${
                                              (itemErrors?.[item.productId] || Number(localQuantities[item.productId] ?? item.quantity) > Number(item.availableStock))
                                                  ? "border-rose-300! bg-rose-50! ring-1 ring-rose-200"
                                                  : "border-slate-200 bg-slate-50"
                                          }`}
                                      >
                                          <div className="flex min-w-0 flex-1 items-center gap-3">
                                              <input
                                                  type="checkbox"
                                                  disabled={Boolean(buyNowId) && String(item.productId) !== buyNowId}
                                                  checked={selectedProductIds.includes(
                                                      item.productId,
                                                  )}
                                                  onChange={(event) =>
                                                      setExcludedProductIds(
                                                          (prev) =>
                                                              event.target
                                                                  .checked
                                                                  ? prev.filter(
                                                                        (id) =>
                                                                            id !==
                                                                            item.productId,
                                                                    )
                                                                  : Array.from(
                                                                        new Set(
                                                                            [
                                                                                ...prev,
                                                                                item.productId,
                                                                            ],
                                                                        ),
                                                                    ),
                                                      )
                                                  }
                                                  aria-label={`Select ${item.productName}`}
                                                  className="h-4 w-4 shrink-0 accent-emerald-700"
                                              />
                                              <Link
                                                  to={productPath({ productId: item.productId, name: item.productName })}
                                                  className="store-cart-picture relative"
                                                  aria-label={`View ${item.productName}`}
                                              >
                                                  <ProductImage
                                                      src={
                                                          item.mediumImageUrl ||
                                                          item.thumbnailUrl
                                                      }
                                                      alt={item.productName}
                                                      className={Number(item.availableStock) <= 0 ? "opacity-60 blur-[2px]" : ""}
                                                  />
                                                  {Number(item.availableStock) <= 0 && (
                                                      <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                                                          <span className="rounded-md bg-white/95 px-1.5 py-1 text-center text-[10px] font-bold text-red-700 shadow-sm">No stock</span>
                                                      </span>
                                                  )}
                                              </Link>
                                              <div>
                                                  <Link
                                                      to={productPath({ productId: item.productId, name: item.productName })}
                                                      className="store-cart-name"
                                                      title={item.productName}
                                                  >
                                                      {item.productName}
                                                  </Link>
                                                  <p className="text-xs text-slate-500">
                                                      Unit:{" "}
                                                      {formatMoney(
                                                          item.unitPrice,
                                                      )}
                                                  </p>
                                                  {Number(localQuantities[item.productId] ?? item.quantity) > Number(item.availableStock) ? (
                                                      <div role="status" className="mt-2 rounded-lg border border-red-200 bg-red-100/70 px-3 py-2 text-sm text-red-800">
                                                          <p className="font-semibold">{Number(item.availableStock) > 0 ? "Stock has changed" : "Currently out of stock"}</p>
                                                          <p className="mt-1 text-xs">You have {localQuantities[item.productId] ?? item.quantity} in your cart, but only {item.availableStock} are available. {Number(item.availableStock) > 0 ? "Reduce the quantity to continue." : "Remove this item or unselect it to continue."}</p>
                                                          {Number(item.availableStock) > 0 && <button type="button" disabled={isMutatingCart} onClick={() => changeQuantity(item.productId, Number(item.availableStock))} className="mt-2 rounded-md bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50">Update quantity to {item.availableStock}</button>}
                                                      </div>
                                                  ) : Number(item.availableStock) > 0 && Number(item.availableStock) <= 5 ? (
                                                      <div className="mt-2"><LowStockNotice quantity={item.availableStock} /></div>
                                                  ) : null}
                                                  {itemErrors?.[
                                                      item.productId
                                                  ] ? (
                                                      <p className="text-xs font-semibold text-rose-700">
                                                          {
                                                              itemErrors[
                                                                  item.productId
                                                              ]
                                                          }
                                                      </p>
                                                  ) : null}
                                              </div>
                                          </div>
                                          <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
                                              <button
                                                  type="button"
                                                  onClick={() =>
                                                      changeQuantity(
                                                          item.productId,
                                                          Math.max(
                                                              1,
                                                              item.quantity - 1,
                                                          ),
                                                      )
                                                  }
                                                  disabled={
                                                      isMutatingCart ||
                                                      item.quantity <= 1
                                                  }
                                                  aria-label={`Decrease quantity of ${item.productName}`}
                                                  className="h-10 w-10 rounded-md border border-slate-300 text-sm"
                                              >
                                                  -
                                              </button>
                                              <input
                                                  type="number"
                                                  aria-label={`Quantity of ${item.productName}`}
                                                  min="1"
                                                  value={
                                                      localQuantities[
                                                          item.productId
                                                      ] ?? item.quantity
                                                  }
                                                  onChange={(e) => {
                                                      const val =
                                                          e.target.value;
                                                      setLocalQuantities(
                                                          (prev) => ({
                                                              ...prev,
                                                              [item.productId]:
                                                                  val,
                                                          }),
                                                      );
                                                  }}
                                                  onBlur={(e) => {
                                                      const val =
                                                          parseInt(
                                                              e.target.value,
                                                          ) || 1;
                                                      changeQuantity(
                                                          item.productId,
                                                          Math.max(1, val),
                                                      );
                                                  }}
                                                  disabled={isMutatingCart}
                                                  className="h-8 w-20 rounded-md border border-slate-300 text-center text-sm font-semibold"
                                              />
                                              <button
                                                  type="button"
                                                  onClick={() =>
                                                      changeQuantity(
                                                          item.productId,
                                                          item.quantity + 1,
                                                      )
                                                  }
                                                  disabled={
                                                      isMutatingCart ||
                                                      Number(
                                                          item.quantity || 0,
                                                      ) >=
                                                          Number(
                                                              item.availableStock ||
                                                                  0,
                                                          )
                                                  }
                                                  aria-label={`Increase quantity of ${item.productName}`}
                                                  className="h-10 w-10 rounded-md border border-slate-300 text-sm"
                                                  title={
                                                      Number(
                                                          item.quantity || 0,
                                                      ) >=
                                                      Number(
                                                          item.availableStock ||
                                                              0,
                                                      )
                                                          ? "Stock limit reached"
                                                          : "Increase quantity"
                                                  }
                                              >
                                                  +
                                              </button>
                                              <button
                                                  type="button"
                                                  onClick={() =>
                                                      removeFromCart(
                                                          item.productId,
                                                      )
                                                  }
                                                  disabled={isMutatingCart}
                                                  className="h-8 rounded-md border border-rose-300 px-2 text-xs font-semibold text-rose-700"
                                              >
                                                  Remove
                                              </button>
                                          </div>
                                      </div>
                                  ))}
                              </div>
                          ) : (
                              <div className="store-empty">
                                  <StoreIcon name="cart" />
                                  <h3>Your next project starts here</h3>
                                  <p>
                                      Add the components you need and we will
                                      keep them here.
                                  </p>
                                  <Link
                                      to="/client#products"
                                      className="store-button"
                                  >
                                      Explore components{" "}
                                      <StoreIcon name="arrow" />
                                  </Link>
                              </div>
                          )}
                      </article>

                      <article className="store-order-summary rounded-2xl border border-slate-200 bg-white p-5">
                          <h2 className="mb-4 text-lg font-semibold text-slate-900">
                              Your cart summary
                          </h2>
                          <div className="space-y-2 text-sm text-slate-700">
                              <p className="store-summary-row">
                                  <span>Items</span>
                                  <span>{summary.totalItems}</span>
                              </p>
                              <p className="store-summary-row">
                                  <span>Subtotal</span>
                                  <span>
                                      {formatMoney(summary.subtotalAmount)}
                                  </span>
                              </p>
                              <p className="store-summary-row">
                                  <span>Shipping</span>
                                  <span>
                                      {summary.couponCode ? (
                                          <>
                                              <span className="mr-2 text-slate-400 line-through">
                                                  {formatMoney(
                                                      summary.originalShippingFee,
                                                  )}
                                              </span>
                                              <span className="font-semibold text-emerald-700">
                                                  Free
                                              </span>
                                          </>
                                      ) : (
                                          formatMoney(summary.shippingFee)
                                      )}
                                  </span>
                              </p>
                              {summary.couponCode && (
                                  <p className="store-summary-row text-emerald-700">
                                      <span>
                                          Free delivery coupon (
                                          {summary.couponCode})
                                      </span>
                                      <span>
                                          -
                                          {formatMoney(
                                              summary.couponDiscountAmount,
                                          )}
                                      </span>
                                  </p>
                              )}

                              {(feePercentage > 0 ||
                                  Number(summary.paymentFeeGstAmount || 0) >
                                      0) && (
                                  <p className="store-summary-row">
                                      <span>
                                          {feeLabel} ({formattedFeePercentage}%)
                                          + GST (18%)
                                      </span>
                                      <span>
                                          {formatMoney(
                                              Number(
                                                  summary.paymentFeeAmount || 0,
                                              ) +
                                                  Number(
                                                      summary.paymentFeeGstAmount ||
                                                          0,
                                                  ),
                                          )}
                                      </span>
                                  </p>
                              )}

                              <p className="store-summary-row">
                                  <span>Tax</span>
                                  <span>{formatMoney(summary.taxAmount)}</span>
                              </p>
                              <p className="store-summary-row border-t border-slate-200 pt-2 text-base font-semibold text-slate-900">
                                  <span>Cart total</span>
                                  <span>
                                      {formatMoney(summary.totalAmount)}
                                  </span>
                              </p>
                          </div>
                          {checkoutQuote.isLoading && (
                              <p className="mt-3 text-xs text-slate-500">
                                  Confirming checkout amount...
                              </p>
                          )}
                          {checkoutQuote.error && (
                              <p
                                  role="alert"
                                  className="mt-3 text-xs text-red-600"
                              >
                                  {checkoutQuote.error}
                              </p>
                          )}
                          {/* Temp don't keep visible this option. */}
                          {/* <div className="mt-4 rounded-xl bg-slate-50 p-3">
                <label htmlFor="coupon-code" className="text-xs font-semibold uppercase tracking-wide text-slate-600">Free delivery coupon</label>
                <div className="mt-2 flex gap-2"><input id="coupon-code" value={couponInput} onChange={event => setCouponInput(event.target.value.toUpperCase())} placeholder="Enter code" maxLength="32" disabled={!!appliedCouponCode} className="h-10 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-sm uppercase" />
                  {appliedCouponCode ? <button type="button" onClick={() => { setAppliedCouponCode(""); setCouponInput(""); }} className="rounded-lg border border-slate-300 px-3 text-sm font-semibold">Remove</button> : <button type="button" onClick={() => setAppliedCouponCode(normalizeCouponCode(couponInput))} disabled={!normalizeCouponCode(couponInput)} className="rounded-lg bg-slate-900 px-3 text-sm font-semibold text-white disabled:opacity-50">Apply</button>}
                </div>
                {appliedCouponCode && checkoutQuote.quote?.couponCode && <p className="mt-2 text-xs font-semibold text-emerald-700">{checkoutQuote.quote.couponCode} applied — delivery is free.</p>}
              </div> */}
                          <ShippingMethodSelector
                              selectedMethod={shippingMethod}
                              setSelectedMethod={setShippingMethod}
                              disabled={isMutatingCart}
                          />
                          <PaymentGatewaySelector
                              {...paymentOptions}
                              disabled={isMutatingCart}
                          />
                          <div className="mt-4 grid gap-2">
                              <button
                                  type="button"
                                  onClick={() =>
                                      checkout(
                                          selectedProductIds,
                                          paymentOptions.selectedGateway,
                                          appliedCouponCode,
                                          shippingMethod,
                                      )
                                  }
                                  disabled={
                                      isMutatingCart ||
                                      hasSelectedStockShortage ||
                                      !selectedProductIds.length ||
                                      !paymentOptions.selectedGateway ||
                                      !shippingMethod ||
                                      checkoutQuote.isLoading ||
                                      !checkoutQuote.quote
                                  }
                                  className="h-10 rounded-lg bg-blue-600 px-3 text-sm font-semibold text-white disabled:opacity-50"
                              >
                                  Checkout Selected ({selectedProductIds.length}
                                  )
                              </button>
                              <button
                                  type="button"
                                  onClick={clearCart}
                                  disabled={
                                      isMutatingCart || !cart?.items?.length
                                  }
                                  className="h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-700 disabled:opacity-50"
                              >
                                  Clear Cart
                              </button>
                          </div>
                      </article>
                  </div>
              )}
          </section>
          <StoreFooter />
      </main>
  );
};

export default ClientCartView;
