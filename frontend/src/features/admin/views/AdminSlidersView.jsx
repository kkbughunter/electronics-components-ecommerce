import PromotionExpiry from "../components/PromotionExpiry";
import { useCallback, useEffect, useMemo, useState } from "react";
import homeSliderApi from "../../../core/api/homeSliderApi";
import getApiErrorMessage from "../../../core/utils/apiError";
import { getUserRoles } from "../../../core/auth/session";
import SingleImagePicker from "../components/SingleImagePicker";
import AdminRightPanel from "../components/AdminRightPanel";
import AdminConsoleLayout from "../components/AdminConsoleLayout";

const PLACEMENT_OPTIONS = [
  { value: "LIMITED_OFFER", label: "Limited Offer" },
  { value: "CATEGORY_HIGHLIGHT", label: "Category Highlight" },
];

const initialForm = {
  homeSliderId: null,
  title: "",
  subtitle: "",
  description: "",
  imageUrl: "",
  ctaLabel: "",
  targetUrl: "",
  placementTag: "LIMITED_OFFER",
  displayOrder: 0,
  startDt: "",
  endDt: "",
  isActive: true,
};

const toDateTimeInputValue = (value) => {
  if (!value) {
    return "";
  }
  const asString = String(value);
  return asString.length >= 16 ? asString.slice(0, 16) : asString;
};

const toApiDateTime = (value) => {
  if (!value) {
    return null;
  }
  return value.length === 16 ? `${value}:00` : value;
};

const orderByDisplayOrder = (a, b) => {
  const orderA = Number(a?.displayOrder ?? 0);
  const orderB = Number(b?.displayOrder ?? 0);
  if (orderA !== orderB) {
    return orderA - orderB;
  }
  return Number(a?.homeSliderId ?? 0) - Number(b?.homeSliderId ?? 0);
};

const AdminSlidersView = () => {
  const canUploadImage = getUserRoles().includes("SUPER_ADMIN");
  const [imageFile, setImageFile] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [sliders, setSliders] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [filterTag, setFilterTag] = useState("");
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [draggingSliderId, setDraggingSliderId] = useState(null);

  const loadSliders = useCallback(async (tag = "") => {
    setIsLoading(true);
    try {
      const params = tag ? { tag } : {};
      const response = await homeSliderApi.getAdminSliders(params);
      const payload = Array.isArray(response?.data?.data)
        ? response.data.data
        : [];
      setSliders(payload);
    } catch (err) {
      setSliders([]);
      setError(getApiErrorMessage(err, "Unable to load sliders."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSliders("");
  }, [loadSliders]);

  const filteredSliders = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return sliders;
    }
    return sliders.filter((slider) =>
      [slider?.title, slider?.subtitle, slider?.targetUrl, slider?.placementTag]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [search, sliders]);

  const orderedSliders = useMemo(
    () => [...filteredSliders].sort(orderByDisplayOrder),
    [filteredSliders],
  );

  const resetForm = () => {
    setImageFile(null);
    setForm(initialForm);
  };

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    if (error || success) {
      setError("");
      setSuccess("");
    }
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    setIsSubmitting(true);

    try {
      const payload = {
        title: form.title.trim(),
        subtitle: form.subtitle.trim() || null,
        description: form.description.trim() || null,
        imageUrl: form.imageUrl.trim(),
        ctaLabel: form.ctaLabel.trim() || null,
        targetUrl: form.targetUrl.trim(),
        placementTag: form.placementTag,
        displayOrder: Number(form.displayOrder || 0),
        startDt: toApiDateTime(form.startDt),
        endDt: toApiDateTime(form.endDt),
        isActive: Boolean(form.isActive),
      };

      if (canUploadImage && imageFile) delete payload.imageUrl;

      if (form.homeSliderId) {
        await homeSliderApi.updateSlider(form.homeSliderId, payload, canUploadImage ? imageFile : null);
        setSuccess("Slider updated successfully.");
      } else {
        await homeSliderApi.createSlider(payload, canUploadImage ? imageFile : null);
        setSuccess("Slider created successfully.");
      }

      resetForm();
      setIsFormOpen(false);
      await loadSliders(filterTag);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to save slider."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (slider) => {
    setImageFile(null);
    setIsFormOpen(true);
    setForm({
      homeSliderId: slider.homeSliderId,
      title: slider.title || "",
      subtitle: slider.subtitle || "",
      description: slider.description || "",
      imageUrl: slider.imageUrl || "",
      ctaLabel: slider.ctaLabel || "",
      targetUrl: slider.targetUrl || "",
      placementTag: slider.placementTag || "LIMITED_OFFER",
      displayOrder: Number(slider.displayOrder || 0),
      startDt: toDateTimeInputValue(slider.startDt),
      endDt: toDateTimeInputValue(slider.endDt),
      isActive: Boolean(slider.isActive),
    });
    setError("");
    setSuccess("");
  };

  const handleDelete = async (slider) => {
    if (!window.confirm("Delete this slider?")) return;
    setIsSubmitting(true);
    setError("");
    setSuccess("");
    try {
      await homeSliderApi.deleteSlider(slider.homeSliderId);
      if (form.homeSliderId === slider.homeSliderId) { resetForm(); setIsFormOpen(false); }
      setSuccess("Slider deleted successfully.");
      await loadSliders(filterTag);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to delete slider."));
    } finally { setIsSubmitting(false); }
  };

  const handleToggleStatus = async (slider) => {
    if (!slider?.homeSliderId) {
      return;
    }
    setError("");
    setSuccess("");
    setIsSubmitting(true);

    try {
      if (slider.isActive) {
        await homeSliderApi.deactivateSlider(slider.homeSliderId);
        setSuccess(`Slider "${slider.title}" deactivated.`);
      } else {
        await homeSliderApi.activateSlider(slider.homeSliderId);
        setSuccess(`Slider "${slider.title}" activated.`);
      }
      await loadSliders(filterTag);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to update slider status."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const buildSliderUpdatePayload = (slider, displayOrder) => ({
    title: slider?.title?.trim() || "",
    subtitle: slider?.subtitle?.trim() || null,
    description: slider?.description?.trim() || null,
    imageUrl: slider?.imageUrl?.trim() || "",
    ctaLabel: slider?.ctaLabel?.trim() || null,
    targetUrl: slider?.targetUrl?.trim() || "",
    placementTag: slider?.placementTag || "LIMITED_OFFER",
    displayOrder: Number(displayOrder || 0),
    startDt: toApiDateTime(toDateTimeInputValue(slider?.startDt)),
    endDt: toApiDateTime(toDateTimeInputValue(slider?.endDt)),
    isActive: Boolean(slider?.isActive),
  });

  const persistSliderOrder = async (orderedItems) => {
    const normalized = orderedItems.map((item, index) => ({
      ...item,
      displayOrder: index,
    }));
    const oldOrderById = new Map(
      sliders.map((item) => [
        item.homeSliderId,
        Number(item.displayOrder ?? 0),
      ]),
    );
    const changed = normalized.filter(
      (item) =>
        oldOrderById.get(item.homeSliderId) !== Number(item.displayOrder ?? 0),
    );

    if (!changed.length) {
      return;
    }

    setError("");
    setSuccess("");
    setIsSubmitting(true);
    try {
      await Promise.all(
        changed.map((item) =>
          homeSliderApi.updateSlider(
            item.homeSliderId,
            buildSliderUpdatePayload(item, item.displayOrder),
          ),
        ),
      );
      setSliders(normalized);
      setSuccess("Slider order updated successfully.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to reorder sliders."));
      await loadSliders(filterTag);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSliderDragStart = (event, sliderId) => {
    if (search.trim()) {
      event.preventDefault();
      setError("Clear search before reordering sliders.");
      return;
    }
    setDraggingSliderId(sliderId);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(sliderId));
  };

  const handleSliderDrop = async (targetSliderId) => {
    if (!draggingSliderId || draggingSliderId === targetSliderId) {
      return;
    }
    const ordered = [...sliders].sort(orderByDisplayOrder);
    const fromIndex = ordered.findIndex(
      (item) => item.homeSliderId === draggingSliderId,
    );
    const toIndex = ordered.findIndex(
      (item) => item.homeSliderId === targetSliderId,
    );
    if (fromIndex < 0 || toIndex < 0) {
      return;
    }
    const moved = [...ordered];
    const [draggedItem] = moved.splice(fromIndex, 1);
    moved.splice(toIndex, 0, draggedItem);
    await persistSliderOrder(moved);
  };

  return (
    <AdminConsoleLayout
      activeNav="sliders"
      title="Sliders"
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search sliders..."
      topActions={
        <>
          <button
            type="button"
            className="admin-primary"
            onClick={() => {
              resetForm();
              setError("");
              setSuccess("");
              setIsFormOpen(true);
            }}
          >
            + New Slider
          </button>
          <div className="flex flex-wrap justify-end gap-2">
            <select
              value={filterTag}
              onChange={(event) => {
                const nextTag = event.target.value;
                setFilterTag(nextTag);
                loadSliders(nextTag);
              }}
              className="h-10 w-full rounded-xl border border-[#d8dde6] bg-white px-3 text-xs font-semibold text-[#334155] sm:w-auto"
            >
              <option value="">All Tags</option>
              {PLACEMENT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => loadSliders(filterTag)}
              className="h-10 rounded-xl border border-[#d8dde6] bg-white px-3 text-xs font-semibold text-[#334155]"
            >
              Refresh
            </button>
          </div>
        </>
      }
    >
      <div className="space-y-4">
        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        ) : null}
        {success ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            {success}
          </div>
        ) : null}

        <section className="space-y-4">
          <article className="rounded-2xl border border-[#e2e6ee] bg-white p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#111827]">
                Slider List
              </h2>
              <p className="text-xs text-[#94a3b8]">
                {orderedSliders.length} total
              </p>
            </div>

            {isLoading ? (
              <p className="text-sm text-[#64748b]">Loading sliders...</p>
            ) : orderedSliders.length ? (
              <div className="overflow-x-auto rounded-xl border border-[#edf0f3]">
                <table className="min-w-full border-collapse bg-white">
                  <thead>
                    <tr className="border-b border-[#edf0f3] text-left text-xs uppercase tracking-[0.08em] text-[#94a3b8]">
                      <th className="px-3 py-2">Poster</th>
                      <th className="px-3 py-2">Details</th>
                      <th className="px-3 py-2">Placement</th>
                      <th className="px-3 py-2">Order</th>
                      <th className="px-3 py-2">Ends in</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orderedSliders.map((slider, index) => (
                      <tr
                        key={slider.homeSliderId}
                        className="border-b border-[#f1f5f9] text-sm text-[#334155]"
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={async () => {
                          await handleSliderDrop(slider.homeSliderId);
                          setDraggingSliderId(null);
                        }}
                      >
                        <td className="px-3 py-2">
                          {slider.imageUrl ? (
                            <img
                              src={slider.imageUrl}
                              alt={slider.title || "Slider poster"}
                              className="h-14 w-24 rounded-md border border-[#e2e8f0] object-cover"
                              loading="lazy"
                            />
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <p
                            className="max-w-[280px] truncate font-medium text-[#111827]"
                            title={slider.title}
                          >
                            {slider.title}
                          </p>
                          <p
                            className="max-w-[280px] truncate text-xs text-[#64748b]"
                            title={slider.targetUrl}
                          >
                            {slider.targetUrl}
                          </p>
                        </td>
                        <td className="px-3 py-2">{slider.placementTag}</td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              draggable={!isSubmitting && !search.trim()}
                              onDragStart={(event) =>
                                handleSliderDragStart(
                                  event,
                                  slider.homeSliderId,
                                )
                              }
                              onDragEnd={() => setDraggingSliderId(null)}
                              disabled={isSubmitting || Boolean(search.trim())}
                              className="h-7 rounded-md border border-[#d8dde6] px-2 text-xs font-semibold text-[#334155] disabled:opacity-40"
                              title="Drag to reorder"
                            >
                              Drag
                            </button>
                            <span>
                              {Number(slider.displayOrder ?? index) + 1}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2"><PromotionExpiry endDt={slider.endDt} /></td>
                        <td className="px-3 py-2">
                          <span
                            className={`rounded-full px-2 py-1 text-xs font-semibold ${
                              slider.isActive
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {slider.isActive ? "ACTIVE" : "INACTIVE"}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleEdit(slider)}
                              disabled={isSubmitting}
                              className="h-8 rounded-md border border-[#d8dde6] px-2 text-xs font-semibold text-[#334155]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(slider)}
                              disabled={isSubmitting}
                              className={`h-8 rounded-md px-2 text-xs font-semibold ${
                                slider.isActive
                                  ? "border border-rose-300 text-rose-700"
                                  : "border border-emerald-300 text-emerald-700"
                              }`}
                            >
                              {slider.isActive ? "Deactivate" : "Activate"}
                            </button>
                            <button type="button" disabled={isSubmitting} onClick={() => handleDelete(slider)} className="h-8 rounded-md border border-rose-300 px-2 text-xs font-semibold text-rose-700">Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-[#64748b]">No sliders found.</p>
            )}
          </article>
        </section>
      </div>
      <AdminRightPanel
        isOpen={isFormOpen}
        title={form.homeSliderId ? "Update Slider" : "Create Slider"}
        busy={isSubmitting}
        onClose={() => setIsFormOpen(false)}
      >
        {error && (
          <p role="alert" className="admin-feedback is-error">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="admin-feedback is-success">
            {success}
          </p>
        )}
        <article className="rounded-2xl border border-[#e2e6ee] bg-white p-3 sm:p-4">
          <h2 className="text-base font-semibold text-[#111827]">
            {form.homeSliderId ? "Update Slider" : "Create Slider"}
          </h2>

          <form className="mt-4 space-y-3" onSubmit={handleSubmit}>
            <label className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#64748b]">
                Title
              </span>
              <input
                type="text"
                name="title"
                value={form.title}
                onChange={handleChange}
                placeholder="Limited offer title"
                required
                className="h-10 w-full rounded-lg border border-[#d8dde6] bg-white px-3 text-sm text-[#334155] outline-none focus:border-[#94a3b8]"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#64748b]">
                Subtitle
              </span>
              <input
                type="text"
                name="subtitle"
                value={form.subtitle}
                onChange={handleChange}
                placeholder="Short subtitle"
                className="h-10 w-full rounded-lg border border-[#d8dde6] bg-white px-3 text-sm text-[#334155] outline-none focus:border-[#94a3b8]"
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#64748b]">
                Description
              </span>
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                rows={3}
                placeholder="Optional description"
                className="w-full rounded-lg border border-[#d8dde6] bg-white px-3 py-2 text-sm text-[#334155] outline-none focus:border-[#94a3b8]"
              />
            </label>

            {canUploadImage ? (
              <SingleImagePicker file={imageFile} existingUrl={form.imageUrl} onChange={setImageFile} width={1600} height={500} disabled={isSubmitting} required />
            ) : form.imageUrl ? <img src={form.imageUrl} alt="Current image" className="max-h-48 rounded-lg object-contain" /> : null}

            <div className="grid gap-3 md:grid-cols-2">
              <label className="space-y-1">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#64748b]">
                  CTA Label
                </span>
                <input
                  type="text"
                  name="ctaLabel"
                  value={form.ctaLabel}
                  onChange={handleChange}
                  placeholder="Start Shopping"
                  className="h-10 w-full rounded-lg border border-[#d8dde6] bg-white px-3 text-sm text-[#334155] outline-none focus:border-[#94a3b8]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#64748b]">
                  Display Order (optional)
                </span>
                <input
                  type="number"
                  min="0"
                  name="displayOrder"
                  value={form.displayOrder}
                  onChange={handleChange}
                  className="h-10 w-full rounded-lg border border-[#d8dde6] bg-white px-3 text-sm text-[#334155] outline-none focus:border-[#94a3b8]"
                />
              </label>
            </div>

            <label className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#64748b]">
                Target URL
              </span>
              <input
                type="text"
                name="targetUrl"
                value={form.targetUrl}
                onChange={handleChange}
                placeholder="/products/1 or https://..."
                required
                className="h-10 w-full rounded-lg border border-[#d8dde6] bg-white px-3 text-sm text-[#334155] outline-none focus:border-[#94a3b8]"
              />
            </label>

            <div className="grid gap-3 md:grid-cols-2">
              <label className="space-y-1">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#64748b]">
                  Placement Tag
                </span>
                <select
                  name="placementTag"
                  value={form.placementTag}
                  onChange={handleChange}
                  className="h-10 w-full rounded-lg border border-[#d8dde6] bg-white px-3 text-sm text-[#334155] outline-none focus:border-[#94a3b8]"
                >
                  {PLACEMENT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#64748b]">
                  Active
                </span>
                <div className="flex h-10 items-center rounded-lg border border-[#d8dde6] bg-white px-3">
                  <input
                    type="checkbox"
                    name="isActive"
                    checked={form.isActive}
                    onChange={handleChange}
                    className="h-4 w-4"
                  />
                  <span className="ml-2 text-sm text-[#334155]">
                    Enable slider
                  </span>
                </div>
              </label>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <label className="space-y-1">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#64748b]">
                  Start Date
                </span>
                <input
                  type="datetime-local"
                  name="startDt"
                  value={form.startDt}
                  onChange={handleChange}
                  className="h-10 w-full rounded-lg border border-[#d8dde6] bg-white px-3 text-sm text-[#334155] outline-none focus:border-[#94a3b8]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#64748b]">
                  End Date
                </span>
                <input
                  type="datetime-local"
                  name="endDt"
                  value={form.endDt}
                  onChange={handleChange}
                  className="h-10 w-full rounded-lg border border-[#d8dde6] bg-white px-3 text-sm text-[#334155] outline-none focus:border-[#94a3b8]"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="submit"
                disabled={isSubmitting}
                className="h-10 rounded-lg bg-[#111827] px-4 text-sm font-semibold text-white disabled:opacity-50"
              >
                {isSubmitting
                  ? "Saving..."
                  : form.homeSliderId
                    ? "Update Slider"
                    : "Create Slider"}
              </button>
              {form.homeSliderId ? (
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setIsFormOpen(false);
                  }}
                  className="h-10 rounded-lg border border-[#d8dde6] px-4 text-sm font-semibold text-[#334155]"
                >
                  Cancel Edit
                </button>
              ) : null}
            </div>
          </form>
        </article>
      </AdminRightPanel>
    </AdminConsoleLayout>
  );
};

export default AdminSlidersView;
