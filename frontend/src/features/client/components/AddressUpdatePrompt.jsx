import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import customerApi from "../../../core/api/customerApi";
import { hasAnyRole, isAuthenticated } from "../../../core/auth/session";
import IndiaStateSelect from "../../../core/components/IndiaStateSelect";
import { useIndianStates } from "../../../core/hooks/useIndianStates";
import getApiErrorMessage from "../../../core/utils/apiError";
import {
  ADDRESS_TYPE_LABELS,
  findAddressesNeedingState,
  isValidIndianState,
  toAddressRequest,
} from "../../../core/utils/addressStates";

const DISMISSED_KEY = "addressStatePromptDismissed";
const RECHECK_MS = 60_000;
// Cart is where checkout starts: the prompt cannot be dismissed there.
const REQUIRED_PATHS = ["/client/cart"];
// The account page shows the same fields itself.
const HIDDEN_PATHS = ["/client/account"];

const readDismissed = () => {
  try {
    return window.sessionStorage.getItem(DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
};

const writeDismissed = () => {
  try {
    window.sessionStorage.setItem(DISMISSED_KEY, "1");
  } catch {
    // Storage can be blocked; the prompt then simply shows again on the next page.
  }
};

const isCustomerSession = () =>
  isAuthenticated() && hasAnyRole(["USER"]) && !hasAnyRole(["ADMIN", "SUPER_ADMIN"]);

/**
 * Mounted once for the whole app. A signed-in customer whose default billing or shipping address
 * has a state that is not a state of India is asked to pick it. Dismissible once per session on
 * normal pages; required on the cart, because checkout is blocked until it is fixed.
 */
const AddressUpdatePrompt = () => {
  const { pathname } = useLocation();
  const { states } = useIndianStates();
  const [profile, setProfile] = useState(null);
  const [draft, setDraft] = useState(null);
  const [dismissed, setDismissed] = useState(readDismissed);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const checkedAt = useRef(0);

  const customer = isCustomerSession();
  const required = REQUIRED_PATHS.some((path) => pathname.startsWith(path));
  const hidden = HIDDEN_PATHS.some((path) => pathname.startsWith(path));

  useEffect(() => {
    if (!customer || hidden) return undefined;
    if (Date.now() - checkedAt.current < RECHECK_MS) return undefined;
    let active = true;
    customerApi
      .getMyProfile()
      .then((response) => {
        if (!active) return;
        const data = response?.data?.data || null;
        checkedAt.current = Date.now();
        setProfile(data);
        setDraft(data && {
          billingAddress: { ...data.billingAddress },
          shippingAddress: { ...data.shippingAddress },
        });
      })
      .catch(() => {
        // The prompt is optional on every page except checkout; a failed check stays silent.
      });
    return () => {
      active = false;
    };
  }, [customer, hidden, pathname]);

  const needed = useMemo(() => findAddressesNeedingState(profile, states), [profile, states]);
  const visible = customer && !hidden && needed.length > 0 && (required || !dismissed);
  if (!visible || !draft) return null;

  const allChosen = needed.every((type) => isValidIndianState(draft[type]?.state, states));

  const chooseState = (type, value) => {
    setError("");
    setDraft((previous) => ({ ...previous, [type]: { ...previous[type], state: value } }));
  };

  const dismiss = () => {
    writeDismissed();
    setDismissed(true);
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await customerApi.updateMyProfile({
        firstName: profile.firstName,
        lastName: profile.lastName || null,
        gender: (profile.gender || "").toUpperCase() || null,
        dateOfBirth: profile.dateOfBirth || null,
        phoneNumber:
          profile.phoneNumber ||
          profile.shippingAddress?.phoneNumber ||
          profile.billingAddress?.phoneNumber ||
          null,
        billingAddress: toAddressRequest(draft.billingAddress),
        shippingAddress: toAddressRequest(draft.shippingAddress),
      });
      const refreshed = await customerApi.getMyProfile();
      const data = refreshed?.data?.data || null;
      checkedAt.current = Date.now();
      setProfile(data);
      setDraft(data && {
        billingAddress: { ...data.billingAddress },
        shippingAddress: { ...data.shippingAddress },
      });
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to save your address. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="address-state-prompt-title"
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
      >
        <h2 id="address-state-prompt-title" className="text-lg font-semibold text-slate-900">
          Confirm your state
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Choose the state of India for your saved address so we can calculate delivery and tax correctly.
          {required ? " You need to do this before checkout." : ""}
        </p>

        {needed.map((type) => (
          <div key={type} className="mt-4 space-y-1">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">
              {ADDRESS_TYPE_LABELS[type]}: State
            </span>
            <IndiaStateSelect
              name="state"
              value={draft[type]?.state || ""}
              onChange={(event) => chooseState(type, event.target.value)}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        ))}

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          {!required && (
            <button
              type="button"
              onClick={dismiss}
              className="h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700"
            >
              Later
            </button>
          )}
          <button
            type="button"
            onClick={save}
            disabled={saving || !allChosen}
            className="h-10 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save and continue"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AddressUpdatePrompt;
