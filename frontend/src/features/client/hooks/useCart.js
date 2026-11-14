import { useCallback, useEffect, useMemo, useState } from "react";
import cartApi from "../../../core/api/cartApi";
import { completeCheckoutPayment } from "../../../core/utils/paymentCheckout";
import getApiErrorMessage from "../../../core/utils/apiError";

import { checkoutMessage, isCheckoutComplete } from "../../../core/utils/checkoutSession.js";

const emptyCart = {
  cartId: null,
  subtotalAmount: 0,
  shippingFee: 0,
  taxAmount: 0,
  discountAmount: 0,
  totalAmount: 0,
  totalItems: 0,
  items: [],
};

const parseInsufficientStockProductId = (message) => {
  if (typeof message !== "string") {
    return null;
  }
  const match = message.match(/insufficient stock for product:\s*(\d+)/i);
  if (!match) {
    return null;
  }
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) ? parsed : null;
};

const normalizeCart = (payload) => {
  const raw = payload || {};
  return {
    ...emptyCart,
    ...raw,
    subtotalAmount: Number(raw?.subtotalAmount ?? raw?.subtotal ?? 0),
    shippingFee: Number(raw?.shippingFee ?? 0),
    taxAmount: Number(raw?.taxAmount ?? 0),
    discountAmount: Number(raw?.discountAmount ?? 0),
    totalAmount: Number(raw?.totalAmount ?? 0),
    totalItems: Number(raw?.totalItems ?? 0),
    items: Array.isArray(raw?.items) ? raw.items : [],
  };
};

const useCart = ({ enabled = true } = {}) => {
  const [cart, setCart] = useState(emptyCart);
  const [isLoadingCart, setIsLoadingCart] = useState(false);
  const [isMutatingCart, setIsMutatingCart] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [itemErrors, setItemErrors] = useState({});
  const [pendingCheckouts, setPendingCheckouts] = useState([]);
  const [pendingError, setPendingError] = useState("");
  const loadPendingCheckouts = useCallback(async () => {
    try {
      const response = await cartApi.getPendingCheckouts();
      setPendingCheckouts(response?.data?.data || []);
      setPendingError("");
    } catch { setPendingError("Unable to load pending payments. Refresh before starting another checkout."); }
  }, []);

  const loadCart = useCallback(async () => {
    setIsLoadingCart(true);
    try {
      const response = await cartApi.getMyCart();
      const nextCart = normalizeCart(response?.data?.data);
      setCart(nextCart);
      const validProductIds = new Set((nextCart.items || []).map((item) => Number(item?.productId)));
      setItemErrors((prev) =>
        Object.fromEntries(
          Object.entries(prev).filter(([productId]) => validProductIds.has(Number(productId))),
        ),
      );
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to load cart."));
      setCart(emptyCart);
      setItemErrors({});
    } finally {
      setIsLoadingCart(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    loadCart();
    loadPendingCheckouts();
  }, [enabled, loadCart, loadPendingCheckouts]);

  const addToCart = async (productId, quantity = 1) => {
    if (!enabled) {
      return;
    }
    if (!productId) {
      return;
    }
    setIsMutatingCart(true);
    setError("");
    setSuccess("");
    try {
      const response = await cartApi.addItem({ productId, quantity });
      setCart(normalizeCart(response?.data?.data));
      setSuccess("Added to cart.");
      setItemErrors((prev) => {
        if (!Object.prototype.hasOwnProperty.call(prev, productId)) {
          return prev;
        }
        const next = { ...prev };
        delete next[productId];
        return next;
      });
    } catch (err) {
      const message = getApiErrorMessage(err, "Unable to add item to cart.");
      setError(message);
      const insufficientProductId =
        parseInsufficientStockProductId(message) || (Number.isFinite(Number(productId)) ? Number(productId) : null);
      if (message.toLowerCase().includes("insufficient stock for product") && insufficientProductId !== null) {
        setItemErrors((prev) => ({
          ...prev,
          [insufficientProductId]: message,
        }));
      }
    } finally {
      setIsMutatingCart(false);
    }
  };

  const updateQuantity = async (productId, quantity) => {
    if (!enabled) {
      return;
    }
    if (!productId || quantity < 1) {
      return;
    }
    setIsMutatingCart(true);
    setError("");
    setSuccess("");
    try {
      const response = await cartApi.updateItemQuantity(productId, { quantity });
      setCart(normalizeCart(response?.data?.data));
      setItemErrors((prev) => {
        if (!Object.prototype.hasOwnProperty.call(prev, productId)) {
          return prev;
        }
        const next = { ...prev };
        delete next[productId];
        return next;
      });
    } catch (err) {
      const message = getApiErrorMessage(err, "Unable to update cart item.");
      setError(message);
      const isInsufficientStockError = message.toLowerCase().includes("insufficient stock for product");
      if (isInsufficientStockError) {
        const insufficientProductId =
          parseInsufficientStockProductId(message) || (Number.isFinite(Number(productId)) ? Number(productId) : null);
        if (insufficientProductId !== null) {
          setItemErrors((prev) => ({
            ...prev,
            [insufficientProductId]: message,
          }));
        }
      }
    } finally {
      setIsMutatingCart(false);
    }
  };

  const removeFromCart = async (productId) => {
    if (!enabled) {
      return;
    }
    if (!productId) {
      return;
    }
    setIsMutatingCart(true);
    setError("");
    setSuccess("");
    try {
      const response = await cartApi.removeItem(productId);
      setCart(normalizeCart(response?.data?.data));
      setItemErrors((prev) => {
        if (!Object.prototype.hasOwnProperty.call(prev, productId)) {
          return prev;
        }
        const next = { ...prev };
        delete next[productId];
        return next;
      });
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to remove cart item."));
    } finally {
      setIsMutatingCart(false);
    }
  };

  const clearCart = async () => {
    if (!enabled) {
      return;
    }
    setIsMutatingCart(true);
    setError("");
    setSuccess("");
    try {
      const response = await cartApi.clearCart();
      setCart(normalizeCart(response?.data?.data));
      setSuccess("Cart cleared.");
      setItemErrors({});
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to clear cart."));
    } finally {
      setIsMutatingCart(false);
    }
  };

  const checkout = async (productIds = [], gateway) => {
    if (!enabled) {
      return;
    }
    if (!Array.isArray(productIds) || !productIds.length) {
      setError("Please select at least one item to checkout.");
      return;
    }
    setIsMutatingCart(true);
    setError("");
    setSuccess("");
    try {
      const response = await cartApi.checkout({ productIds, gateway });
      const session = response?.data?.data;
      setPendingCheckouts((previous) => [...previous.filter((item) => item.checkoutId !== session.checkoutId), session]);
      const result = await completeCheckoutPayment(session);
      setSuccess(checkoutMessage(result));
      if (isCheckoutComplete(result)) await loadCart();
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to confirm checkout. Check pending payments before trying again."));
    } finally {
      await loadPendingCheckouts();
      setIsMutatingCart(false);
    }
  };

  const recoverCheckout = async (session, resume = false, close = false) => {
    setIsMutatingCart(true);
    setError(""); setSuccess("");
    try {
      const result = close ? (await cartApi.closeCheckout(session.checkoutId))?.data?.data
        : await completeCheckoutPayment(session, resume);
      setSuccess(checkoutMessage(result));
      if (isCheckoutComplete(result)) await loadCart();
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to confirm payment. Check status before paying again."));
    } finally {
      await loadPendingCheckouts();
      setIsMutatingCart(false);
    }
  };

  const cartCount = useMemo(() => Number(cart?.totalItems || 0), [cart?.totalItems]);

  return {
    cart,
    cartCount,
    pendingCheckouts,
    pendingError,
    recoverCheckout,
    loadPendingCheckouts,
    isLoadingCart,
    isMutatingCart,
    error,
    success,
    itemErrors,
    loadCart,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    checkout,
  };
};

export default useCart;
