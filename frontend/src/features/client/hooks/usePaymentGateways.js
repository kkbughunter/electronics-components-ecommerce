import { useEffect, useState } from "react";
import paymentApi from "../../../core/api/paymentApi";
import getApiErrorMessage from "../../../core/utils/apiError";

export default function usePaymentGateways() {
  const [gateways, setGateways] = useState([]);
  const [selectedGateway, setSelectedGateway] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    paymentApi.getAvailableGateways().then((response) => {
      if (!active) return;
      const available = (response?.data?.data || []).map((option) =>
        typeof option === "string"
          ? { gateway: option, feePercentage: option === "CASHFREE" ? 1.95 : 2 }
          : { gateway: option.gateway, feePercentage: Number(option.feePercentage || 0) },
      ).filter((option) => option.gateway);
      setGateways(available);
      setSelectedGateway(available[0]?.gateway || "");
    }).catch((err) => {
      if (active) setError(getApiErrorMessage(err, "Unable to load payment options. Please refresh."));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const selectedOption = gateways.find((option) => option.gateway === selectedGateway);
  return {
    gateways,
    selectedGateway,
    selectedFeePercentage: selectedOption?.feePercentage || 0,
    setSelectedGateway,
    loading,
    error,
  };
}
