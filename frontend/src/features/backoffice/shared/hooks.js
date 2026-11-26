import { useEffect, useRef, useState } from "react";
import getApiErrorMessage from "../../../core/utils/apiError";
import { get } from "./api";

export const money = value => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(Number(value || 0));
export function useData(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    get(path).then(value => { if (active) { setData(value); setError(""); } })
      .catch(e => { if (active) setError(getApiErrorMessage(e, "Unable to load data")); });
    return () => { active = false; };
  }, [path, revision]);
  return { data, error, reload: () => setRevision(v => v + 1) };
}
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function run(action, success = "Saved successfully") {
    setBusy(true); setError(""); setMessage("");
    try { const result = await action(); setMessage(success); return result; }
    catch (e) { setError(getApiErrorMessage(e, "Unable to save. Please check the details and retry.")); return null; }
    finally { setBusy(false); }
  }
  return { busy, message, error, run };
}
export function useRequestKey() {
  const request = useRef(null);
  return data => {
    const fingerprint = JSON.stringify(data);
    if (request.current?.fingerprint !== fingerprint) request.current = { fingerprint, key: crypto.randomUUID() };
    return request.current.key;
  };
}
