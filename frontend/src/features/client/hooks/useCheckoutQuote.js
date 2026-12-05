import { useEffect, useRef, useState } from "react";
import cartApi from "../../../core/api/cartApi";
import getApiErrorMessage from "../../../core/utils/apiError";
import { checkoutQuoteKey } from "./checkoutQuoteKey.js";

export default function useCheckoutQuote(productIds, gateway, couponCode = "", cartItems = []) {
  const productIdsKey = [...productIds].sort((a, b) => a - b).join(",");
  const cartKey = checkoutQuoteKey(productIds, cartItems);
  const [quote, setQuote] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef(0);

  useEffect(() => {
    const id = ++requestId.current;
    if (!productIdsKey || !gateway) {
      const timer = window.setTimeout(() => {
        if (id !== requestId.current) return;
        setQuote(null);
        setError("");
        setIsLoading(false);
      }, 0);
      return () => window.clearTimeout(timer);
    }
    const selectedIds = productIdsKey.split(",").map(Number);
    const timer = window.setTimeout(async () => {
      setIsLoading(true);
      setError("");
      try {
        const response = await cartApi.getCheckoutQuote({ productIds: selectedIds, gateway, couponCode: couponCode || null });
        if (id === requestId.current) setQuote(response?.data?.data || null);
      } catch (err) {
        if (id === requestId.current) {
          setQuote(null);
          setError(getApiErrorMessage(err, "Unable to confirm the checkout amount."));
        }
      } finally {
        if (id === requestId.current) setIsLoading(false);
      }
    }, 150);
    return () => {
      window.clearTimeout(timer);
      requestId.current += 1;
    };
  }, [productIdsKey, cartKey, gateway, couponCode]);

  return { quote, isLoading, error };
}
