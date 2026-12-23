import { useEffect, useState } from "react";
import locationApi from "../api/locationApi";
import getApiErrorMessage from "../utils/apiError";

// The list is the same for every address form, so one request is shared by all of them.
let statesRequest = null;
let loadedStates = null;

const loadIndianStates = () => {
  if (!statesRequest) {
    statesRequest = locationApi
      .getIndianStates()
      .then((response) => {
        loadedStates = Array.isArray(response?.data?.data) ? response.data.data : [];
        return loadedStates;
      })
      .catch((err) => {
        statesRequest = null;
        throw err;
      });
  }
  return statesRequest;
};

export const useIndianStates = () => {
  const [states, setStates] = useState(loadedStates || []);
  const [status, setStatus] = useState(loadedStates ? "ready" : "loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (loadedStates) return undefined;
    let active = true;
    loadIndianStates()
      .then((list) => {
        if (!active) return;
        setStates(list);
        setStatus("ready");
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(getApiErrorMessage(err, "Unable to load states."));
        setStatus("error");
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const retry = () => {
    setStatus("loading");
    setErrorMessage("");
    setAttempt((count) => count + 1);
  };

  return { states, status, errorMessage, retry };
};
