import { useIndianStates } from "../hooks/useIndianStates";

/**
 * State of India dropdown. Works inside a form whose change handler reads event.target name/value,
 * so it can replace a text input with name="state" directly.
 */
const IndiaStateSelect = ({ value, onChange, name = "state", className = "", required = true }) => {
  const { states, status, errorMessage, retry } = useIndianStates();
  const isLegacyValue = Boolean(value) && status === "ready" && !states.includes(value);

  return (
    <div className="space-y-1">
      <select
        name={name}
        value={value || ""}
        onChange={onChange}
        required={required}
        disabled={status !== "ready"}
        className={className}
      >
        <option value="">
          {status === "loading" ? "Loading states..." : status === "error" ? "States unavailable" : "Select state"}
        </option>
        {isLegacyValue && <option value={value}>{value} (please choose again)</option>}
        {states.map((state) => (
          <option key={state} value={state}>
            {state}
          </option>
        ))}
      </select>
      {status === "error" && (
        <p className="flex items-center gap-2 text-xs text-red-600">
          <span>{errorMessage}</span>
          <button type="button" onClick={retry} className="font-semibold underline">
            Retry
          </button>
        </p>
      )}
    </div>
  );
};

export default IndiaStateSelect;
