import { useCallback, useEffect, useMemo, useState } from "react";
import customerApi from "../../../core/api/customerApi";
import { getAuthMeta } from "../../../core/auth/session";
import getApiErrorMessage from "../../../core/utils/apiError";
import StoreFooter from "../components/StoreFooter";
import ClientTopNav from "../components/ClientTopNav";
import IndiaStateSelect from "../../../core/components/IndiaStateSelect";

const FIXED_COUNTRY = "India";

const emptyAddress = {
  addressId: null,
  fullName: "",
  phoneNumber: "",
  line1: "",
  line2: "",
  landmark: "",
  city: "",
  district: "",
  state: "",
  country: FIXED_COUNTRY,
  postalCode: "",
};

const initialProfile = {
  firstName: "",
  lastName: "",
  gender: "",
  dateOfBirth: "",
  phoneNumber: "",
  billingAddress: { ...emptyAddress },
  shippingAddress: { ...emptyAddress },
};

const formatAddressLine = (address) => {
  const parts = [
    address?.line1,
    address?.line2,
    address?.landmark,
    address?.city,
    address?.district,
    address?.state,
    address?.country,
    address?.postalCode,
  ]
    .map((value) => String(value || "").trim())
    .filter(Boolean);
  return parts.length ? parts.join(", ") : "-";
};

const ProfileField = ({ label, children, className = "" }) => (
  <label className={`space-y-1 ${className}`}>
    <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">
      {label}
    </span>
    {children}
  </label>
);

const AddressForm = ({ title, value, onChange }) => (
  <article className="rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-sm">
    <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.08em] text-slate-700">
      {title}
    </h3>
    <div className="grid gap-3 md:grid-cols-2">
      <ProfileField label="Full Name">
        <input
          type="text"
          name="fullName"
          value={value.fullName}
          onChange={onChange}
          placeholder="Full Name"
          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          required
        />
      </ProfileField>
      <ProfileField label="WhatsApp Mobile Number">
        <input
          type="tel"
          name="phoneNumber"
          value={value.phoneNumber}
          onChange={onChange}
          placeholder="WhatsApp mobile number"
          autoComplete="tel"
          inputMode="numeric"
          pattern="[0-9]{10}"
          minLength={10}
          maxLength={10}
          title="Enter exactly 10 digits, without spaces or a country code."
          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          required
        />
      </ProfileField>
      <ProfileField label="Address Line 1" className="md:col-span-2">
        <input
          type="text"
          name="line1"
          value={value.line1}
          onChange={onChange}
          placeholder="Address Line 1"
          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          required
        />
      </ProfileField>
      <ProfileField label="Address Line 2" className="md:col-span-2">
        <input
          type="text"
          name="line2"
          value={value.line2}
          onChange={onChange}
          placeholder="Address Line 2"
          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </ProfileField>
      <ProfileField label="Landmark">
        <input
          type="text"
          name="landmark"
          value={value.landmark}
          onChange={onChange}
          placeholder="Landmark"
          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          required
        />
      </ProfileField>
      <ProfileField label="City">
        <input
          type="text"
          name="city"
          value={value.city}
          onChange={onChange}
          placeholder="City"
          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          required
        />
      </ProfileField>
      <ProfileField label="District">
        <input
          type="text"
          name="district"
          value={value.district}
          onChange={onChange}
          placeholder="District"
          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          required
        />
      </ProfileField>
      <ProfileField label="State">
        <IndiaStateSelect
          name="state"
          value={value.state}
          onChange={onChange}
          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100"
        />
      </ProfileField>
      <ProfileField label="Country">
        <input
          type="text"
          name="country"
          value={FIXED_COUNTRY}
          readOnly
          tabIndex={-1}
          aria-readonly="true"
          className="h-10 w-full cursor-not-allowed rounded-lg border border-slate-300 bg-slate-100 px-3 text-sm text-slate-500 outline-none"
        />
      </ProfileField>
      <ProfileField label="Postal Code">
        <input
          type="text"
          name="postalCode"
          value={value.postalCode}
          onChange={onChange}
          placeholder="Postal Code"
          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          required
        />
      </ProfileField>
    </div>
  </article>
);

const AddressSummaryCard = ({ title, value }) => (
  <article className="rounded-2xl border border-slate-200 bg-slate-50 p-4 shadow-sm">
    <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-slate-700">
      {title}
    </h3>
    <p className="mt-2 text-sm font-semibold text-slate-900">
      {value?.fullName || "-"}
    </p>
    <p className="text-xs text-slate-600">WhatsApp: {value?.phoneNumber || "-"}</p>
    <p className="mt-1 text-xs text-slate-600">{formatAddressLine(value)}</p>
  </article>
);

const ClientAccountView = () => {
  const authMeta = getAuthMeta();
  const [profile, setProfile] = useState(initialProfile);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadProfile = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await customerApi.getMyProfile();
      const data = response?.data?.data || {};
      const savedPhoneNumber = data?.phoneNumber || data?.shippingAddress?.phoneNumber || data?.billingAddress?.phoneNumber || "";
      setProfile({
        firstName: data?.firstName || "",
        lastName: data?.lastName || "",
        gender: (data?.gender || "").toUpperCase(),
        dateOfBirth: data?.dateOfBirth || "",
        phoneNumber: savedPhoneNumber,
        billingAddress: {
          ...emptyAddress,
          ...data?.billingAddress,
        },
        shippingAddress: {
          ...emptyAddress,
          ...data?.shippingAddress,
        },
      });
      if (!savedPhoneNumber) setIsEditing(true);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to load profile."));
      setProfile(initialProfile);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleFieldChange = useCallback((event) => {
    const { name, value } = event.target;
    setError("");
    setSuccess("");
    setProfile((prev) => ({ ...prev, [name]: value }));
  }, []);

  const handleAddressChange = useCallback(
    (type) => (event) => {
      const { name, value } = event.target;
      setError("");
      setSuccess("");
      setProfile((prev) => ({
        ...prev,
        [type]: {
          ...prev[type],
          [name]: value,
        },
      }));
    },
    [],
  );

  const handleBillingChange = useMemo(
    () => handleAddressChange("billingAddress"),
    [handleAddressChange],
  );
  const handleShippingChange = useMemo(
    () => handleAddressChange("shippingAddress"),
    [handleAddressChange],
  );

  const copyBillingToShipping = () => {
    setProfile((prev) => ({
      ...prev,
      shippingAddress: {
        ...prev.billingAddress,
        addressId: prev.shippingAddress.addressId || null,
      },
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    const phoneFields = [
      ["Profile phone number", profile.phoneNumber],
      ["Billing phone number", profile.billingAddress.phoneNumber],
      ["Shipping phone number", profile.shippingAddress.phoneNumber],
    ];
    const invalidPhone = phoneFields.find(([, value]) => !/^[0-9]{10}$/.test(value || ""));
    if (invalidPhone) {
      setError(`${invalidPhone[0]} must contain exactly 10 digits, without spaces or a country code.`);
      return;
    }
    setIsSaving(true);

    try {
      const payload = {
        firstName: profile.firstName.trim(),
        lastName: profile.lastName.trim() || null,
        gender: profile.gender || null,
        dateOfBirth: profile.dateOfBirth || null,
        phoneNumber: profile.phoneNumber.trim(),
        billingAddress: {
          ...profile.billingAddress,
          country: FIXED_COUNTRY,
          addressId: profile.billingAddress.addressId || null,
        },
        shippingAddress: {
          ...profile.shippingAddress,
          country: FIXED_COUNTRY,
          addressId: profile.shippingAddress.addressId || null,
        },
      };
      await customerApi.updateMyProfile(payload);
      setSuccess("Profile updated successfully.");
      setIsEditing(false);
      await loadProfile();
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to update profile."));
    } finally {
      setIsSaving(false);
    }
  };

  const accountInitials =
    `${(profile?.firstName || authMeta?.email || "U").charAt(0)}${(profile?.lastName || "").charAt(0)}`.toUpperCase();

  return (
    <main className="storefront flex min-h-screen flex-col">
      <ClientTopNav title="My Profile" eyebrow="Account Center" showLogout />

      <section
        id="main-content"
        tabIndex="-1"
        className="store-container store-page-content"
      >
        <div className="store-page-heading">
          <p className="store-eyebrow">YOUR VILLPO</p>
          <h1>Your account</h1>
          <p>Keep your contact details and delivery addresses ready for your next order.</p>
        </div>
        <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-24">
            <div className="flex flex-col items-center gap-3 text-center">
                <div className="store-avatar">{accountInitials || "U"}</div>
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold text-slate-900">
                    {profile.firstName
                      ? `${profile.firstName} ${profile.lastName}`.trim()
                      : "Complete your profile"}
                  </h2>
                  <p className="text-sm text-slate-600">
                    {authMeta?.email || "-"}
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-500">{profile.phoneNumber || "Phone number needed for delivery"}</p>
                </div>
              <div className="flex w-full flex-col gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={loadProfile}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Refresh Profile
                </button>
                {!isEditing ? (
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setSuccess("");
                      setIsEditing(true);
                    }}
                    className="h-9 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Update Profile
                  </button>
                ) : null}
              </div>
            </div>
          </article>

          <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            {isLoading ? (
              <p className="text-sm text-slate-500">Loading profile...</p>
            ) : !isEditing ? (
              <div className="space-y-4">
                <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.08em] text-slate-700">
                    Personal Info
                  </h3>
                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">
                        First Name
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {profile.firstName || "-"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">
                        Last Name
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {profile.lastName || "-"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">
                        Gender
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {profile.gender || "-"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">
                        Date Of Birth
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {profile.dateOfBirth || "-"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">
                        WhatsApp / Phone Number
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {profile.phoneNumber || "Add a number to continue checkout"}
                      </p>
                    </div>
                  </div>
                </section>

                <div className="grid gap-4 xl:grid-cols-2">
                  <AddressSummaryCard
                    title="Billing Address"
                    value={profile.billingAddress}
                  />
                  <AddressSummaryCard
                    title="Shipping Address"
                    value={profile.shippingAddress}
                  />
                </div>

                {error ? (
                  <p className="text-sm font-medium text-red-600">{error}</p>
                ) : null}
                {success ? (
                  <p className="text-sm font-medium text-emerald-600">
                    {success}
                  </p>
                ) : null}

                <div className="flex justify-end border-t border-slate-200 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setSuccess("");
                      setIsEditing(true);
                    }}
                    className="h-10 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    Edit Details
                  </button>
                </div>
              </div>
            ) : (
              <form className="space-y-4" onSubmit={handleSubmit}>
                {!profile.phoneNumber ? (
                  <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
                    Add a WhatsApp or phone number so we can contact you about delivery. This is required before checkout.
                  </p>
                ) : null}
                <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <h3 className="mb-3 text-sm font-semibold uppercase tracking-[0.08em] text-slate-700">
                    Personal Info
                  </h3>
                  <div className="grid gap-3 md:grid-cols-2">
                    <ProfileField label="First Name">
                      <input
                        type="text"
                        name="firstName"
                        value={profile.firstName}
                        onChange={handleFieldChange}
                        placeholder="First Name"
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        required
                      />
                    </ProfileField>
                    <ProfileField label="Last Name">
                      <input
                        type="text"
                        name="lastName"
                        value={profile.lastName}
                        onChange={handleFieldChange}
                        placeholder="Last Name"
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      />
                    </ProfileField>
                    <ProfileField label="Gender">
                      <select
                        name="gender"
                        value={profile.gender}
                        onChange={handleFieldChange}
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      >
                        <option value="">Select Gender</option>
                        <option value="MALE">Male</option>
                        <option value="FEMALE">Female</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </ProfileField>
                    <ProfileField label="Date Of Birth">
                      <input
                        type="date"
                        name="dateOfBirth"
                        value={profile.dateOfBirth || ""}
                        onChange={handleFieldChange}
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      />
                    </ProfileField>
                    <ProfileField label="WhatsApp / Phone Number">
                      <input
                        type="tel"
                        name="phoneNumber"
                        value={profile.phoneNumber}
                        onChange={handleFieldChange}
                        placeholder="Enter your WhatsApp or phone number"
                        autoComplete="tel"
                        inputMode="numeric"
                        pattern="[0-9]{10}"
                        minLength={10}
                        maxLength={10}
                        title="Enter exactly 10 digits, without spaces or a country code."
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                        required
                      />
                    </ProfileField>
                  </div>
                </section>

                <div className="grid gap-4 xl:grid-cols-2">
                  <AddressForm
                    title="Billing Address"
                    value={profile.billingAddress}
                    onChange={handleBillingChange}
                  />
                  <div className="space-y-2">
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-800">
                      <input type="checkbox" onChange={(event) => event.target.checked && copyBillingToShipping()} />
                      Same as billing address
                    </label>
                    <AddressForm title="Shipping Address" value={profile.shippingAddress} onChange={handleShippingChange} />
                  </div>
                </div>

                {error ? (
                  <p className="text-sm font-medium text-red-600">{error}</p>
                ) : null}
                {success ? (
                  <p className="text-sm font-medium text-emerald-600">
                    {success}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setSuccess("");
                      setIsEditing(false);
                    }}
                    className="h-10 rounded-lg border border-slate-300 px-5 text-sm font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="h-10 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSaving ? "Saving..." : "Save Profile"}
                  </button>
                </div>
              </form>
            )}
          </article>
        </div>
      </section>
      <StoreFooter />
    </main>
  );
};

export default ClientAccountView;
