import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import categoryApi from "../../../core/api/categoryApi";
import productApi from "../../../core/api/productApi";
import {
  clearAuthSession,
  getHomePathByRole,
  hasAnyRole,
  isAuthenticated,
} from "../../../core/auth/session";
import getApiErrorMessage from "../../../core/utils/apiError";
import ProductCard from "../../client/components/ProductCard";
import ProductImage from "../../client/components/ProductImage";
import LowStockNotice from "../../client/components/LowStockNotice";
import ClientTopNav from "../../client/components/ClientTopNav";
import StoreFooter from "../../client/components/StoreFooter";
import StoreIcon from "../../client/components/StoreIcon";
import useCart from "../../client/hooks/useCart";
import { getProductListingDestination } from "../productListingNavigation";
import ProductExternalOffers from "../components/ProductExternalOffers";
import ProductImageZoom from "../components/ProductImageZoom";
import innovationApi from "../../innovation/api";
import ourProductsApi from "../../our-products/api";
import useSeo, { absoluteUrl, clip, sentences, summary } from "../../../core/seo/useSeo";
import { breadcrumbJsonLd, graph, productJsonLd } from "../../../core/seo/structuredData";
import { idFromSlug, ourProductPath, productPath } from "../../../core/utils/slug";

const formatMoney = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const formatDateTime = (value) => {
  if (!value) return "-";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getTagLabel = (tag) => {
  if (tag === "FLASH_SALES") return "Flash Sales";
  if (tag === "TRENDING_PRODUCTS") return "Trending";
  return null;
};

const SvgIcon = ({ path, className = "h-5 w-5 fill-current" }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
    <path d={path} />
  </svg>
);

const SpecRow = ({ label, value }) => (
  <div className="flex items-start justify-between gap-4 border-b border-slate-100 py-2.5 last:border-0">
    <span className="text-sm text-slate-500">{label}</span>
    <span className="text-right text-sm font-medium text-slate-800">
      {value}
    </span>
  </div>
);

const RatingStars = ({ rating, size = "text-base" }) => (
  <span className={`inline-flex gap-0.5 text-amber-400 ${size}`} aria-label={`${rating} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((star) => <span key={star} className={star <= Math.round(Number(rating || 0)) ? "" : "text-slate-200"}>★</span>)}
  </span>
);

// embedded: shown inside the admin product workspace, which has its own header; onSaved tells it about changes.
const ProductDetailView = ({ initialEditMode = false, embedded = false, onSaved }) => {
  const navigate = useNavigate();
  const location = useLocation();
  // The URL is "/products/<name>-<id>" (older links are just "/products/<id>"); the id is what loads the product.
  const { productId: productParam } = useParams();
  const productId = idFromSlug(productParam) ?? productParam;
  const authenticated = isAuthenticated();
  const isAdmin = authenticated && hasAnyRole(["ADMIN", "SUPER_ADMIN"]);
  const isCustomer = authenticated && hasAnyRole(["USER"]);
  useEffect(() => {
    if (isAdmin || initialEditMode) return;
    let active = true;
    innovationApi.byProduct(productId).then(project => {
      if (active && project?.slug) navigate(`/innovation/${project.slug}`, { replace: true });
    }).catch(() => ourProductsApi.detail(productId).then(item => {
      // Every variant of an Our Product has its own product id; keep it so the page opens on that variant.
      if (active && item?.productId) navigate(ourProductPath(item, productId), { replace: true });
    })).catch(() => {});
    return () => { active = false; };
  }, [productId, isAdmin, initialEditMode, navigate]);

  const [product, setProduct] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState("");
  const [isUnavailable, setIsUnavailable] = useState(false);
  const [success, setSuccess] = useState("");
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(false);
  const [isEditMode, setIsEditMode] = useState(initialEditMode);
  const [reviewData, setReviewData] = useState(null);
  const [reviewFilter, setReviewFilter] = useState(0);
  const [reviewSort, setReviewSort] = useState("recent");
  const [isLoadingReviews, setIsLoadingReviews] = useState(false);
  const [isSavingReview, setIsSavingReview] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: "", description: "" });
  const descriptionRef = useRef(null);
  const productFlowRef = useRef(null);
  const [editForm, setEditForm] = useState({
    name: "",
    description: "",
    price: "",
    maxPrice: "",
    gstPercentage: "",
    stockQuantity: "",
    widthCm: "",
    heightCm: "",
    weightKg: "",
    categoryId: "",
    mainImageUploadId: "",
    productTag: "",
  });

  const {
    addToCart,
    cartCount,
    isMutatingCart,
    error: cartError,
    success: cartSuccess,
  } = useCart({
    enabled: isCustomer,
  });

  useEffect(() => {
    const flow = productFlowRef.current;
    const header = document.querySelector(".store-header");
    if (isAdmin || !flow || !header) return;
    const updateOffset = () => flow.style.setProperty("--purchase-sticky-top", `${header.getBoundingClientRect().height + 16}px`);
    updateOffset();
    const observer = new ResizeObserver(updateOffset);
    observer.observe(header);
    return () => observer.disconnect();
  }, [isAdmin, isLoading, product?.productId]);

  const handleAddToCart = (id) => {
    if (!isCustomer) {
      navigate(authenticated ? getHomePathByRole() : "/login");
      return;
    }
    return addToCart(id);
  };

  const applyDescriptionFormat = (type) => {
    const input = descriptionRef.current;
    if (!input) return;
    const current = editForm.description || "";
    const start = input.selectionStart ?? current.length;
    const end = input.selectionEnd ?? current.length;
    const selected = current.slice(start, end);
    let formatted = selected;
    if (type === "bold") formatted = `**${selected || "text"}**`;
    else if (type === "italic") formatted = `*${selected || "text"}*`;
    else if (type === "bullet") formatted = `- ${selected || "item"}`;
    else if (type === "number") formatted = `1. ${selected || "item"}`;
    const nextValue = `${current.slice(0, start)}${formatted}${current.slice(end)}`;
    setEditForm((prev) => ({ ...prev, description: nextValue }));
    requestAnimationFrame(() => {
      input.focus();
      const caret = start + formatted.length;
      input.setSelectionRange(caret, caret);
    });
  };

  const galleryImages = useMemo(() => {
    if (!product?.productId) return [];
    const images = Array.isArray(product?.images) ? product.images : [];
    return images
      .filter(
        (img) =>
          img?.processingStatus === "READY" &&
          Boolean(img?.largeUrl || img?.mediumUrl || img?.thumbnailUrl),
      )
      .map((img) => ({
        uploadId: img.uploadId,
        filename: img?.filename || "Product image",
        url: img.largeUrl || img.mediumUrl || img.thumbnailUrl,
        thumbnailUrl: img.thumbnailUrl || img.mediumUrl || img.largeUrl,
      }));
  }, [product]);

  useEffect(() => {
    if (!galleryImages.length) {
      setSelectedImageIndex(0);
      return;
    }
    setSelectedImageIndex((prev) => Math.min(prev, galleryImages.length - 1));
  }, [galleryImages]);

  const syncProductState = (data) => {
    setProduct(data);
    setEditForm({
      name: data?.name || "",
      description: data?.description || "",
      price: data?.price ?? "",
      maxPrice: data?.maxPrice ?? data?.price ?? "",
      gstPercentage: data?.gstPercentage ?? "",
      stockQuantity: data?.stockQuantity ?? "",
      widthCm: data?.widthCm ?? "",
      heightCm: data?.heightCm ?? "",
      weightKg: data?.weightKg ?? "",
      categoryId: data?.categoryId ?? "",
      mainImageUploadId: data?.mainImageUploadId || "",
      productTag: data?.productTag || "",
    });
  };

  const loadProduct = useCallback(
    async ({ withLoader = false } = {}) => {
      if (withLoader) setIsLoading(true);
      setIsUnavailable(false);
      try {
        const response = await productApi.getProductDetails(productId);
        syncProductState(response?.data?.data || null);
      } catch (err) {
        if (err?.response?.status === 404) setIsUnavailable(true);
        setError(getApiErrorMessage(err, "Unable to load product details."));
      } finally {
        if (withLoader) setIsLoading(false);
      }
    },
    [productId],
  );

  useEffect(() => {
    loadProduct({ withLoader: true });
  }, [loadProduct]);

  const loadReviews = useCallback(async () => {
    if (!isCustomer) {
      setReviewData(null);
      return;
    }
    setReviewData(null);
    setReviewFilter(0);
    setReviewForm({ rating: 5, title: "", description: "" });
    setIsLoadingReviews(true);
    setReviewError("");
    try {
      const response = await productApi.getProductReviews(productId);
      const data = response?.data?.data || null;
      setReviewData(data);
      if (data?.currentUserReview) {
        setReviewForm({
          rating: data.currentUserReview.rating || 5,
          title: data.currentUserReview.title || "",
          description: data.currentUserReview.description || "",
        });
      }
    } catch (err) {
      setReviewError(getApiErrorMessage(err, "Unable to load reviews."));
    } finally {
      setIsLoadingReviews(false);
    }
  }, [isCustomer, productId]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    const hasProcessingImages = (product?.images || []).some((image) =>
      ["PENDING", "PROCESSING"].includes(image?.processingStatus),
    );
    if (!hasProcessingImages) return undefined;

    const timerId = window.setTimeout(() => loadProduct(), 2000);
    return () => window.clearTimeout(timerId);
  }, [loadProduct, product?.images]);

  useEffect(() => {
    const loadCategories = async () => {
      setIsLoadingCategories(true);
      try {
        const response = await categoryApi.getAllCategories();
        const list = Array.isArray(response?.data?.data)
          ? response.data.data
          : [];
        setCategories(
          list
            .map((item) => ({
              categoryId: Number(item?.categoryId),
                parentCategoryId: item?.parentCategoryId,
              categoryName: String(item?.categoryName || "").trim(),
            }))
            .filter(
              (item) => Number.isFinite(item.categoryId) && item.categoryName,
            ),
        );
      } catch {
        setCategories([]);
      } finally {
        setIsLoadingCategories(false);
      }
    };
    loadCategories();
  }, [isAdmin]);

  useEffect(() => {
    const loadRelated = async () => {
      if (!product?.categoryId) {
        setRelatedProducts([]);
        return;
      }
      try {
        const response = await productApi.getActiveProductsByCategory(
          product.categoryId,
          {
            page: 0,
            size: 8,
          },
        );
        const items = response?.data?.data?.content || [];
        setRelatedProducts(
          items
            .filter(
              (item) => Number(item?.productId) !== Number(product.productId),
            )
            .slice(0, 4),
        );
      } catch {
        setRelatedProducts([]);
      }
    };
    loadRelated();
  }, [product?.categoryId, product?.productId]);

  const handleLogout = () => {
    clearAuthSession();
    navigate("/login", { replace: true });
  };

  const handleBack = () => {
    navigate(
      getProductListingDestination({
        isAdmin,
        isCustomer,
        productListLocation: location.state?.productListLocation,
      }),
      { replace: true },
    );
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/api/products/${productId}/share`;
    const shareData = { url: shareUrl };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(shareUrl);
        setSuccess("Share link copied. Paste it in WhatsApp or any app.");
      }
    } catch (err) {
      if (err?.name !== "AbortError") setError("Unable to share this product.");
    }
  };

  const handleEditChange = (event) => {
    const { name, value } = event.target;
    if (error || success) {
      setError("");
      setSuccess("");
    }
    setEditForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleUpdate = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    setIsUpdating(true);
    try {
      const payload = {
        name: editForm.name.trim(),
        description: editForm.description.trim() || null,
        price: Number(editForm.price),
        maxPrice: editForm.maxPrice
          ? Number(editForm.maxPrice)
          : Number(editForm.price),
        gstPercentage: Number(editForm.gstPercentage),
        stockQuantity: Number(editForm.stockQuantity),
        expectedStockQuantity: Number(product.stockQuantity),
        widthCm: Number(editForm.widthCm),
        heightCm: Number(editForm.heightCm),
        weightKg: Number(editForm.weightKg),
        categoryId: editForm.categoryId ? Number(editForm.categoryId) : null,
        mainImageUploadId: editForm.mainImageUploadId.trim() || null,
        productTag: editForm.productTag || null,
      };
      await productApi.updateProduct(productId, payload);
      setSuccess("Product updated successfully.");
      setIsEditMode(false);
      await loadProduct();
      onSaved?.();
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to update product."));
    } finally {
      setIsUpdating(false);
    }
  };

  const handleActivate = async () => {
    setError("");
    setSuccess("");
    setIsUpdating(true);
    try {
      await productApi.activateProduct(productId);
      await loadProduct();
      onSaved?.();
      setSuccess("Product activated successfully.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to activate product. Complete the product details and save its main image first."));
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeactivate = async () => {
    if (!window.confirm(`Deactivate "${product?.name || "this product"}"? It will be hidden from the store and customers can no longer buy it. You can activate it again at any time.`)) return;
    setError("");
    setSuccess("");
    setIsUpdating(true);
    try {
      await productApi.deactivateProduct(productId);
      await loadProduct();
      onSaved?.();
      setSuccess("Product deactivated. It is hidden from the store.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to deactivate product."));
    } finally {
      setIsUpdating(false);
    }
  };

  const handleFileChange = (event) => {
    setSelectedFiles(Array.from(event.target.files || []));
    if (error || success) {
      setError("");
      setSuccess("");
    }
  };

  const handleUploadImages = async (event) => {
    event.preventDefault();
    if (!selectedFiles.length) {
      setError("Please select one or more image files.");
      return;
    }
    setError("");
    setSuccess("");
    setIsUploading(true);
    try {
      const response = await productApi.uploadProductImages(
        productId,
        selectedFiles,
      );
      const uploaded = response?.data?.data || [];
      setSelectedFiles([]);
      setSuccess(
        `Uploaded ${uploaded.length} image(s). WebP variants are being generated.`,
      );
      await loadProduct();
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to upload images."));
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteImage = async (uploadId) => {
    if (!window.confirm("Delete this product photo permanently?")) return;
    setError("");
    setSuccess("");
    try {
      await productApi.deleteProductImage(productId, uploadId);
      if (editForm.mainImageUploadId === uploadId) {
        setEditForm((prev) => ({ ...prev, mainImageUploadId: "" }));
      }
      setSuccess("Product photo deleted.");
      await loadProduct();
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to delete product photo."));
    }
  };

  const handleReviewSubmit = async (event) => {
    event.preventDefault();
    setReviewError("");
    setIsSavingReview(true);
    try {
      await productApi.saveProductReview(productId, {
        rating: Number(reviewForm.rating),
        title: reviewForm.title.trim(),
        description: reviewForm.description.trim(),
      });
      setSuccess("Your verified-purchase review has been saved.");
      await Promise.all([loadReviews(), loadProduct()]);
    } catch (err) {
      setReviewError(getApiErrorMessage(err, "Unable to save your review."));
    } finally {
      setIsSavingReview(false);
    }
  };

  const price = Number(product?.price || 0);
  const maxPrice = Number(product?.maxPrice || product?.price || 0);
  const savePercentage =
    maxPrice > price && maxPrice > 0
      ? Math.round(((maxPrice - price) / maxPrice) * 100)
      : 0;
  const hasMultipleImages = galleryImages.length > 1;
  const activeImage = galleryImages[selectedImageIndex] || null;
  const categoryTrail = [];
  const visitedCategories = new Set();
  let breadcrumbCategory = categories.find(item => Number(item.categoryId) === Number(product?.categoryId));
  while (breadcrumbCategory && !visitedCategories.has(breadcrumbCategory.categoryId)) {
    categoryTrail.unshift(breadcrumbCategory);
    visitedCategories.add(breadcrumbCategory.categoryId);
    breadcrumbCategory = categories.find(item => Number(item.categoryId) === Number(breadcrumbCategory.parentCategoryId));
  }
  if (!categoryTrail.length && product?.categoryName) categoryTrail.push({ categoryId: product.categoryId, categoryName: product.categoryName });
  const storefrontHome = isCustomer ? "/client" : "/";
  const isInStock = Number(product?.stockQuantity || 0) > 0;
  const isLowStock = isInStock && Number(product.stockQuantity) <= 5;
  const tagLabel = getTagLabel(product?.productTag);

  // Search engines and link previews: title, description, canonical "/products/<name>-<id>" and product JSON-LD.
  const seoReady = Boolean(product) && !isEditMode && String(product.productId) === String(productId);
  const canonicalPath = seoReady ? productPath(product) : null;
  const priceLabel = formatMoney(price).replace(/\.00$/, "");
  const seoImages = [...galleryImages]
    .sort((a, b) => (b.uploadId === product?.mainImageUploadId) - (a.uploadId === product?.mainImageUploadId))
    .map((image) => image.url)
    .slice(0, 6);
  useSeo(seoReady ? {
    title: `${product.name} – Buy Online at ${priceLabel} | Villpo Store`,
    description: clip(sentences(
      `Buy ${product.name} online in India at ${priceLabel}${isInStock ? "" : " (currently out of stock)"}`,
      summary(product.description, 220),
      "Delivery across India from Villpo Store",
    ), 160),
    path: canonicalPath,
    type: "product",
    image: seoImages[0],
    imageAlt: product.name,
    price: price > 0 ? price.toFixed(2) : null,
    availability: isInStock ? "in stock" : "out of stock",
    noindex: product.isActive === false,
    jsonLd: graph(
      productJsonLd({
        origin: window.location.origin,
        url: absoluteUrl(canonicalPath),
        name: product.name,
        description: summary(product.description, 5000) || product.name,
        images: seoImages,
        sku: product.productId,
        category: product.categoryName,
        price,
        inStock: isInStock && product.isActive !== false,
        averageRating: product.averageRating,
        reviewCount: product.reviewCount,
      }),
      breadcrumbJsonLd(window.location.origin, [
        { name: "Home", path: "/" },
        ...categoryTrail.map((category) => ({ name: category.categoryName, path: `/search?category=${category.categoryId}` })),
        { name: product.name, path: canonicalPath },
      ]),
    ),
  } : null);

  // Old "/products/<id>" links (and renamed products) move to the current readable URL.
  useEffect(() => {
    if (!canonicalPath || !location.pathname.startsWith("/products/") || location.pathname === canonicalPath) return;
    navigate(`${canonicalPath}${location.search}${location.hash}`, { replace: true, state: location.state });
  }, [canonicalPath, location.pathname, location.search, location.hash, location.state, navigate]);

  const purchasePanel = product && (
<div className="store-purchase-panel lg:rounded-2xl! lg:p-5! lg:shadow-none!">
                <div className="store-detail-price">
                  <div className="flex flex-wrap items-baseline gap-3">
                    <span className="text-3xl font-extrabold text-slate-900">
                      {formatMoney(price)}
                    </span>
                    {maxPrice > price && (
                      <span className="text-lg text-slate-400 line-through">
                        {formatMoney(maxPrice)}
                      </span>
                    )}
                    {savePercentage > 0 && (
                      <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-700">
                        Save {savePercentage}%
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400">
                    Inclusive of all taxes (GST {product.gstPercentage}%)
                  </p>
                  {isLowStock ? <div className="mt-3"><LowStockNotice quantity={product.stockQuantity} /></div> : <div className="mt-3 flex items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full ${isLowStock ? "bg-red-500" : isInStock ? "bg-emerald-500" : "bg-slate-400"}`}
                    />
                    <span
                      className={`text-sm font-medium ${
                        isLowStock ? "text-red-700" : isInStock ? "text-emerald-700" : "text-slate-500"
                      }`}
                    >
                      {isInStock
                        ? "In stock"
                        : "Currently out of stock"}
                    </span>
                  </div>}
                </div>

                {/* Add to Cart / Admin controls */}
                {!isAdmin ? (
                  <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0 lg:[&>p]:col-span-2 lg:[&>.store-policy-link]:col-span-2">
                    <button
                      type="button"
                      onClick={() => handleAddToCart(product?.productId)}
                      disabled={isMutatingCart || !isInStock}
                      className="store-detail-add disabled:opacity-50"
                    >
                      <SvgIcon
                        path="M7 18c-1.1 0-1.99.9-1.99 2A2 2 0 0 0 7 22a2 2 0 0 0 0-4zm10 0a2 2 0 1 0 2 2 2 2 0 0 0-2-2zM7.17 14h9.9a2 2 0 0 0 1.92-1.45L21 6H6.21l-.47-2H2v2h2l2.6 10a2 2 0 0 0 1.94 1.5H19v-2H8.53a.5.5 0 0 1-.48-.36L7.17 14z"
                        className="h-5 w-5 fill-current"
                      />
                      {isMutatingCart
                        ? "Adding to Cart..."
                        : isInStock
                          ? "Add to Cart"
                          : "Out of Stock"}
                    </button>
                    <Link className="store-cart-link" to={isCustomer ? "/client/cart" : "/login"}>View cart <span aria-hidden="true">&rarr;</span></Link>
                    <p className="store-purchase-note">Shipping and order total calculated at checkout.</p>
                    <Link className="store-policy-link" to="/legal/returns">Returns &amp; support</Link>
                    {cartError && (
                      <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-600">
                        {cartError}
                      </p>
                    )}
                    {cartSuccess && (
                      <p className="rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700">
                        {cartSuccess}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="mb-4 flex items-center justify-between gap-2">
                      <h2 className="font-semibold text-slate-900">
                        Admin Controls
                      </h2>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setIsEditMode(false)}
                          className={`h-8 rounded-lg px-3 text-xs font-semibold transition ${
                            !isEditMode
                              ? "bg-slate-900 text-white"
                              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          Overview
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditMode(true)}
                          className={`h-8 rounded-lg px-3 text-xs font-semibold transition ${
                            isEditMode
                              ? "bg-slate-900 text-white"
                              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          Edit
                        </button>
                      </div>
                    </div>

                    {!isEditMode ? (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                          <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                            Pricing
                          </p>
                          <SpecRow
                            label="Selling Price"
                            value={formatMoney(price)}
                          />
                          <SpecRow
                            label="Max Price"
                            value={formatMoney(maxPrice)}
                          />
                          <SpecRow
                            label="Discount"
                            value={`${savePercentage}%`}
                          />
                        </div>
                        <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                          <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                            Inventory
                          </p>
                          <SpecRow
                            label="Stock"
                            value={product?.stockQuantity}
                          />
                          <SpecRow
                            label="GST"
                            value={`${product?.gstPercentage}%`}
                          />
                          <SpecRow
                            label="Weight"
                            value={`${product?.weightKg} kg`}
                          />
                          <SpecRow
                            label="Dimensions"
                            value={`${product?.widthCm} × ${product?.heightCm} cm`}
                          />
                        </div>
                      </div>
                    ) : (
                      <>
                        <form className="grid gap-3" onSubmit={handleUpdate}>
                          <label className="space-y-1">
                            <span className="text-xs font-semibold text-slate-600">
                              Product Name
                            </span>
                            <input
                              type="text"
                              name="name"
                              value={editForm.name}
                              onChange={handleEditChange}
                              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                              placeholder="Product name"
                              required
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-xs font-semibold text-slate-600">
                              Description
                            </span>
                            <div className="mb-1 flex flex-wrap gap-1">
                              {["bold", "italic", "bullet", "number"].map(
                                (type) => (
                                  <button
                                    key={type}
                                    type="button"
                                    onClick={() => applyDescriptionFormat(type)}
                                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold capitalize text-slate-600 hover:bg-slate-50"
                                  >
                                    {type}
                                  </button>
                                ),
                              )}
                            </div>
                            <textarea
                              ref={descriptionRef}
                              name="description"
                              value={editForm.description}
                              onChange={handleEditChange}
                              rows={3}
                              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                              placeholder="Product description"
                            />
                          </label>
                          <div className="grid gap-3 sm:grid-cols-2">
                            {[
                              {
                                name: "price",
                                label: "Price",
                                type: "number",
                                min: "0",
                                step: "0.01",
                              },
                              {
                                name: "maxPrice",
                                label: "Max Price",
                                type: "number",
                                min: "0",
                                step: "0.01",
                              },
                              {
                                name: "gstPercentage",
                                label: "GST %",
                                type: "number",
                                min: "0",
                                max: "100",
                                step: "0.01",
                              },
                              {
                                name: "stockQuantity",
                                label: "Stock",
                                type: "number",
                                min: "0",
                                step: "1",
                              },
                              {
                                name: "widthCm",
                                label: "Width (cm)",
                                type: "number",
                                min: "0",
                                step: "0.01",
                              },
                              {
                                name: "heightCm",
                                label: "Height (cm)",
                                type: "number",
                                min: "0",
                                step: "0.01",
                              },
                              {
                                name: "weightKg",
                                label: "Weight (kg)",
                                type: "number",
                                min: "0",
                                step: "0.001",
                              },
                            ].map((field) => (
                              <label key={field.name} className="space-y-1">
                                <span className="text-xs font-semibold text-slate-600">
                                  {field.label}
                                </span>
                                <input
                                  type={field.type}
                                  name={field.name}
                                  value={editForm[field.name]}
                                  onChange={handleEditChange}
                                  min={field.min}
                                  max={field.max}
                                  step={field.step}
                                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500"
                                  required={[
                                    "price",
                                    "gstPercentage",
                                    "stockQuantity",
                                    "widthCm",
                                    "heightCm",
                                    "weightKg",
                                  ].includes(field.name)}
                                />
                              </label>
                            ))}
                            <label className="space-y-1">
                              <span className="text-xs font-semibold text-slate-600">
                                Category
                              </span>
                              <select
                                name="categoryId"
                                value={editForm.categoryId}
                                onChange={handleEditChange}
                                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500"
                              >
                                <option value="">
                                  {isLoadingCategories
                                    ? "Loading..."
                                    : "Select category"}
                                </option>
                                {categories.map((cat) => (
                                  <option
                                    key={cat.categoryId}
                                    value={cat.categoryId}
                                  >
                                    {cat.categoryName}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="space-y-1">
                              <span className="text-xs font-semibold text-slate-600">
                                Product Tag
                              </span>
                              <select
                                name="productTag"
                                value={editForm.productTag}
                                onChange={handleEditChange}
                                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-500"
                              >
                                <option value="">No tag</option>
                                <option value="FLASH_SALES">Flash Sales</option>
                                <option value="TRENDING_PRODUCTS">
                                  Trending Products
                                </option>
                              </select>
                            </label>
                          </div>
                          <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm text-blue-900">
                            <p className="font-semibold">Primary photo</p>
                            <p className="mt-1 text-xs text-blue-700">Choose a photo below. The selected photo is used across the storefront.</p>
                          </div>
                          {success && (
                            <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">
                              {success}
                            </p>
                          )}
                          {error && (
                            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">
                              {error}
                            </p>
                          )}
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setIsEditMode(false)}
                              className="h-10 flex-1 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={isUpdating}
                              className="h-10 flex-1 rounded-xl bg-slate-900 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
                            >
                              {isUpdating ? "Saving..." : "Save Changes"}
                            </button>
                          </div>
                        </form>

                        <div className="mt-4 border-t border-slate-100 pt-4">
                          <h3 className="mb-3 text-sm font-semibold text-slate-900">
                            Upload Images
                          </h3>
                          <form
                            className="space-y-3"
                            onSubmit={handleUploadImages}
                          >
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              onChange={handleFileChange}
                              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-xl file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-blue-700"
                            />
                            <button
                              type="submit"
                              disabled={isUploading}
                              className="h-10 w-full rounded-xl bg-blue-600 text-sm font-semibold text-white disabled:opacity-60"
                            >
                              {isUploading ? "Uploading..." : "Upload Images"}
                            </button>
                          </form>

                          {(product?.images || []).length > 0 && (
                            <div className="mt-4">
                              <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-slate-400">
                                Uploaded Images — click to set as main
                              </p>
                              <div className="grid grid-cols-3 gap-2">
                                {(product?.images || [])
                                  .filter(
                                    (img) => img?.processingStatus === "READY",
                                  )
                                  .map((img) => (
                                    <div
                                      key={img.uploadId}
                                      className={`relative overflow-hidden rounded-xl border-2 transition ${
                                        editForm.mainImageUploadId ===
                                        img.uploadId
                                          ? "border-blue-500"
                                          : "border-transparent hover:border-slate-300"
                                      }`}
                                    >
                                      <button type="button" onClick={() => setEditForm((prev) => ({ ...prev, mainImageUploadId: img.uploadId }))} className="block w-full" title="Set as primary photo">
                                        <img src={img.thumbnailUrl || img.mediumUrl || img.largeUrl} alt={img.filename || "Product image"} className="aspect-square w-full object-contain" loading="lazy" />
                                      </button>
                                      {editForm.mainImageUploadId === img.uploadId ? <span className="absolute left-1 top-1 rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">PRIMARY</span> : null}
                                      <button type="button" onClick={() => handleDeleteImage(img.uploadId)} className="absolute right-1 top-1 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white" title="Delete photo">Delete</button>
                                    </div>
                                  ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}

                </div>
  );

  const Main = embedded ? "div" : "main";
  return (
    <div className={embedded ? "" : isAdmin ? "min-h-screen bg-slate-50" : "storefront"}>
      {/* ── TOP NAV ── */}
      {embedded ? null : isAdmin ? (
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur-md">
          <div className="flex h-14 items-center justify-between px-4 md:px-6">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleBack}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
              >
                <SvgIcon
                  path="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"
                  className="h-4 w-4 fill-current"
                />
                Back
              </button>
              <span className="hidden rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-700 sm:inline">
                Admin Product Studio
              </span>
            </div>
            <span className="text-sm font-semibold text-slate-500">
              Product #{productId}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
            >
              <SvgIcon
                path="M10 17l1.41-1.41L8.83 13H20v-2H8.83l2.58-2.59L10 7l-5 5 5 5zm-6 3h8v-2H4V6h8V4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2z"
                className="h-4 w-4 fill-current"
              />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>
      ) : (
        <ClientTopNav cartCount={isCustomer ? cartCount : null} />
      )}

      <Main
        id={embedded ? undefined : "main-content"}
        tabIndex={embedded ? undefined : "-1"}
        className={
          embedded
            ? ""
            : isAdmin
            ? "mx-auto max-w-6xl px-4 py-6 md:px-6"
            : "store-container store-detail-content store-page-content lg:max-w-[1280px]! lg:px-10! lg:pt-7! xl:px-12!"
        }
      >
        {isLoading ? (
          <div className="animate-pulse">
            <div className="grid gap-8 lg:grid-cols-2">
              <div className="aspect-square rounded-3xl bg-slate-200" />
              <div className="space-y-4">
                <div className="h-5 w-24 rounded-full bg-slate-200" />
                <div className="h-8 w-3/4 rounded-xl bg-slate-200" />
                <div className="h-5 w-1/2 rounded-xl bg-slate-200" />
                <div className="h-12 w-40 rounded-xl bg-slate-200" />
                <div className="h-12 w-full rounded-2xl bg-slate-200" />
              </div>
            </div>
          </div>
        ) : isUnavailable && !product ? (
          <div className="store-empty rounded-2xl border border-blue-100 bg-blue-50 p-8 text-center">
            <StoreIcon name="chip" />
            <h1 className="text-xl font-semibold text-slate-900">We’re working on it</h1>
            <p className="mx-auto max-w-xl text-slate-600">
              We are working hard to provide this product at the best possible price. Please check back soon.
            </p>
            <button type="button" onClick={() => navigate(isCustomer ? "/client" : "/")} className="store-button">
              Explore available products <StoreIcon name="arrow" />
            </button>
          </div>
        ) : error && !product ? (
          <div className="rounded-2xl bg-red-50 p-6 text-center">
            <p className="text-red-600">{error}</p>
            <button
              type="button"
              onClick={() => loadProduct({ withLoader: true })}
              className="mt-4 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Try Again
            </button>
          </div>
        ) : product ? (
          <>
            <nav aria-label="Breadcrumb" className="mb-5 text-sm text-slate-500 lg:mb-7 lg:border-b lg:border-slate-100 lg:pb-4 lg:text-xs">
              <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <li><Link to={storefrontHome} className="hover:text-blue-600">Home</Link></li>
                {categoryTrail.map(category => <li key={category.categoryId} className="flex items-center gap-2"><span aria-hidden="true">&gt;</span><Link to={`${storefrontHome}?category=${encodeURIComponent(category.categoryId)}#products`} className="hover:text-blue-600">{category.categoryName}</Link></li>)}
                <li className="flex min-w-0 items-center gap-2"><span aria-hidden="true">&gt;</span><span aria-current="page" className="text-slate-800">{product.name}</span></li>
              </ol>
            </nav>
            <div ref={productFlowRef} className="space-y-8 lg:space-y-14">
            {/* ── MAIN PRODUCT LAYOUT ── */}
            <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10 xl:gap-14">
              {/* LEFT: Image Gallery */}
              <div className="store-detail-gallery relative! top-0! mx-auto w-full max-w-xl space-y-3 lg:sticky! lg:top-[var(--purchase-sticky-top,100px)]! lg:mx-0 lg:max-w-none [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:has-[[data-zoom-lens]]:z-20">
                <div className="store-gallery-image aspect-square! max-h-none! p-0! lg:rounded-2xl! lg:bg-white! [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:overflow-visible!">
                  {activeImage && !isInStock ? (
                    <ProductImage src={activeImage.url} alt={product.name} loading="eager" className="absolute inset-0 h-full w-full object-contain object-center opacity-60 blur-[2px]" />
                  ) : activeImage ? (
                    <ProductImageZoom
                      key={activeImage.url}
                      src={activeImage.url}
                      alt={product.name}
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-slate-400">
                      <div className="text-center">
                        <SvgIcon
                          path="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"
                          className="mx-auto h-12 w-12 fill-slate-300"
                        />
                        <p className="mt-2 text-sm text-slate-400">No image</p>
                      </div>
                    </div>
                  )}

                  {!isInStock && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <span className="rounded-full border border-red-200 bg-white/95 px-5 py-2 text-base font-bold text-red-700 shadow-sm">No stock</span>
                    </div>
                  )}

                  {tagLabel && (
                    <span
                      className={`absolute left-4 top-4 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${
                        product.productTag === "FLASH_SALES"
                          ? "bg-red-500 text-white"
                          : "bg-violet-600 text-white"
                      }`}
                    >
                      {tagLabel}
                    </span>
                  )}

                  <button type="button" onClick={handleShare} aria-label="Share product" title="Share product" className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-500">
                    <SvgIcon path="M18 8a3 3 0 1 0-2.83-4 3 3 0 0 0 .08.68L8.91 8.35a3 3 0 1 0 0 7.3l6.34 3.67A3 3 0 1 0 16.25 18l-6.34-3.67a3.04 3.04 0 0 0 0-4.66l6.34-3.67A3 3 0 0 0 18 8z" className="h-4 w-4 fill-current" />
                  </button>

                  {hasMultipleImages && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedImageIndex((prev) =>
                            prev === 0 ? galleryImages.length - 1 : prev - 1,
                          )
                        }
                        className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition hover:bg-black/70"
                        aria-label="Previous image"
                      >
                        <SvgIcon
                          path="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"
                          className="h-4 w-4 fill-current"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedImageIndex((prev) =>
                            prev === galleryImages.length - 1 ? 0 : prev + 1,
                          )
                        }
                        className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition hover:bg-black/70"
                        aria-label="Next image"
                      >
                        <SvgIcon
                          path="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"
                          className="h-4 w-4 fill-current"
                        />
                      </button>
                      <p className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white">
                        {selectedImageIndex + 1} / {galleryImages.length}
                      </p>
                    </>
                  )}
                </div>

                {hasMultipleImages && (
                  <div className="store-gallery-thumbs lg:gap-3! lg:pt-2! lg:[&>button]:basis-16!">
                    {galleryImages.map((img, idx) => (
                      <button
                        key={img.uploadId}
                        type="button"
                        aria-label={`View product image ${idx + 1}`}
                        aria-pressed={idx === selectedImageIndex}
                        onClick={() => setSelectedImageIndex(idx)}
                        className={`overflow-hidden rounded-xl border-2 transition ${
                          idx === selectedImageIndex
                            ? "border-blue-500 shadow-md"
                            : "border-transparent hover:border-slate-300"
                        }`}
                      >
                        <ProductImage
                          src={img.thumbnailUrl}
                          alt={img.filename || `Image ${idx + 1}`}
                          className="aspect-square w-full object-contain"
                          loading="lazy"
                        />
                      </button>
                    ))}
                  </div>
                )}
                <a
                  href={`https://wa.me/919043368684?text=${encodeURIComponent(`Hello, I would like to request a bulk order above ₹10,000 for ${product.name}. Please share bulk pricing, availability, and delivery details.`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 transition hover:border-emerald-300 hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                >
                  <span>
                    <span className="block text-sm font-semibold">Request a bulk order above ₹10,000</span>
                    <span className="mt-1 block text-xs text-emerald-800">Chat with us on WhatsApp for bulk pricing.</span>
                  </span>
                  <StoreIcon name="arrow" className="shrink-0" />
                </a>
              </div>

              {/* RIGHT: Product Info */}
              <div className="store-detail-info min-w-0 lg:gap-5!">
                {/* Product name */}
                <div>
                  <h1 className="text-2xl font-bold leading-snug text-slate-900 md:text-3xl lg:text-[28px]! lg:leading-tight! lg:tracking-tight! xl:text-[30px]!">
                    {product.name}
                  </h1>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                    <RatingStars rating={product.averageRating} />
                    <span className="font-semibold text-slate-800">{Number(product.reviewCount || 0) ? Number(product.averageRating || 0).toFixed(1) : "New"}</span>
                    {isAdmin ? <span>{Number(product.reviewCount || 0)} reviews</span> : <a href="#product-reviews" className="store-review-link">{Number(product.reviewCount || 0)} ratings &amp; reviews</a>}
                    <span className="text-slate-300">•</span>
                    <span>{Number(product.purchaserCount || 0)} purchased</span>
                  </div>

                </div>

                {purchasePanel}
                {isAdmin && (
                  <ProductExternalOffers
                    key={product.productId}
                    productId={product.productId}
                    canEdit={authenticated && hasAnyRole(["SUPER_ADMIN"])}
                  />
                )}
                {product.description && (
                  <div className="store-detail-description lg:py-5! lg:[&>h2]:mb-3! lg:[&>h2]:text-base! lg:[&>p]:text-sm! lg:[&>p]:leading-7!">
                    <h2>About this component</h2>
                    <p>{product.description}</p>
                  </div>
                )}

                {/* Customer-only: product details */}
                {!isAdmin && (
                  <div className="store-detail-specs rounded-xl border border-slate-200 bg-white p-5 lg:rounded-2xl lg:bg-slate-50/50">
                    <h2 className="mb-4 text-base font-bold text-slate-900">
                      Product Details
                    </h2>
                    <SpecRow
                      label="Category"
                      value={product.categoryName || "—"}
                    />
                    <SpecRow label="Weight" value={`${product?.weightKg} kg`} />
                    <SpecRow
                      label="Dimensions"
                      value={`${product?.widthCm} × ${product?.heightCm} cm`}
                    />
                    <SpecRow label="GST" value={`${product.gstPercentage}%`} />
                    {tagLabel && (
                      <SpecRow label="Collection" value={tagLabel} />
                    )}
                    <SpecRow
                      label="Added"
                      value={formatDateTime(product.createdDt)}
                    />
                  </div>
                )}

                {hasAnyRole(["SUPER_ADMIN"]) && !isEditMode && (success || error) ? (
                  <p role={error ? "alert" : "status"} className={`rounded-xl px-3 py-2 text-sm ${error ? "bg-red-50 text-red-600" : "bg-emerald-50 font-medium text-emerald-700"}`}>
                    {error || success}
                  </p>
                ) : null}

                {hasAnyRole(["SUPER_ADMIN"]) && product.isActive === false && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <p className="mb-2 text-sm text-amber-900">This product is inactive. Save its main image and complete its details before publishing.</p>
                    <button type="button" onClick={handleActivate} disabled={isUpdating || isUploading || isEditMode} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{isUpdating ? "Saving..." : "Activate product"}</button>
                    {isEditMode ? <p className="mt-2 w-full text-xs text-slate-500">Save or cancel your edits to change the product status.</p> : null}
                  </div>
                )}

                {hasAnyRole(["SUPER_ADMIN"]) && product.isActive !== false && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-sm text-slate-700"><span className="mr-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">Active</span>Visible in the store.</p>
                    <button type="button" onClick={handleDeactivate} disabled={isUpdating || isUploading || isEditMode} className="rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50">{isUpdating ? "Saving..." : "Deactivate product"}</button>
                    {isEditMode ? <p className="mt-2 w-full text-xs text-slate-500">Save or cancel your edits to change the product status.</p> : null}
                  </div>
                )}

                {isAdmin && (
                  <p className="text-xs text-slate-400">
                    Created {formatDateTime(product.createdDt)} &middot; Updated{" "}
                    {formatDateTime(product.modifiedDt)}
                  </p>
                )}
              </div>
            </div>



            {/* Customer reviews */}
            {!isAdmin && (
              <section id="product-reviews" className="store-reviews lg:border-t lg:border-slate-200 lg:pt-10!">
                <div className="store-section-heading"><div><p className="store-eyebrow">FROM THE MAKER COMMUNITY</p><h2>Ratings &amp; Reviews</h2></div></div>
                <div className="store-reviews-layout">
                  <aside className="store-rating-summary">
                    <h3>Customer reviews</h3>
                    <div className="store-rating-score"><strong>{Number(product.reviewCount || 0) ? Number(product.averageRating || 0).toFixed(1) : "\u2014"}</strong><span>out of 5</span></div>
                    <RatingStars rating={product.averageRating} size="text-xl" />
                    <p>{Number(product.reviewCount || 0)} customer ratings</p>
                    {isCustomer && !isLoadingReviews && !reviewError && [5, 4, 3, 2, 1].map((rating) => {
                      const reviews = reviewData?.reviews || [];
                      const count = reviews.filter((review) => Number(review.rating) === rating).length;
                      const percent = reviews.length ? Math.round(count / reviews.length * 100) : 0;
                      return <button key={rating} type="button" className="store-rating-bar" aria-pressed={reviewFilter === rating} aria-label={`Filter ${rating} star reviews, ${percent} percent`} onClick={() => setReviewFilter(reviewFilter === rating ? 0 : rating)}>
                        <span>{rating} star</span><span className="store-rating-track"><span style={{ width: `${percent}%` }} /></span><span>{percent}%</span>
                      </button>;
                    })}
                    <div className="store-review-invitation">
                      {!isCustomer ? <Link className="store-cart-link" to="/login">Sign in to read reviews</Link> : reviewData?.canReview ? <a className="store-cart-link" href="#write-review">{reviewData.currentUserReview ? "Update your review" : "Write a review"}</a> : <p>Reviews are available to verified purchasers.</p>}
                    </div>
                  </aside>
                  <div className="store-reviews-main">
                    {!isCustomer && <div className="store-review-empty"><h3>Discover what other makers think</h3><p>Sign in to read verified customer reviews.</p><Link to="/login" className="store-text-link">Sign in &rarr;</Link></div>}
                    {isLoadingReviews && <p role="status" className="store-review-empty">Loading customer reviews...</p>}
                    {reviewError && <div role="alert" className="store-notice is-error">{reviewError}<button type="button" onClick={loadReviews}>Try again</button></div>}
                {!isLoadingReviews && reviewData?.canReview && (
                 
<form id="write-review" onSubmit={handleReviewSubmit} className="store-review-form">
  <h3 className="font-semibold text-slate-900">
    {reviewData.currentUserReview ? "Update your review" : "Write a review"}
  </h3>

  <p className="mt-1 text-xs text-slate-600">
    Only customers who paid for this product can submit a review.
  </p>

  {/* Rating - First */}
  <fieldset className="mt-4">
    <legend className="text-sm font-medium text-slate-700">
      Rating
    </legend>

    <div className="mt-1.5 flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((rating) => (
        <label key={rating} className="cursor-pointer">
          <input
            type="radio"
            name="rating"
            value={rating}
            checked={Number(reviewForm.rating) === rating}
            onChange={(event) =>
              setReviewForm((previous) => ({
                ...previous,
                rating: event.target.value,
              }))
            }
            className="peer sr-only"
          />

          <span className="sr-only">
            {rating} {rating === 1 ? "star" : "stars"}
          </span>

          <span
            aria-hidden="true"
            className={`grid h-9 w-8 place-items-center text-2xl leading-none transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-blue-500 ${
              rating <= Number(reviewForm.rating)
                ? "text-amber-500"
                : "text-slate-300"
            }`}
          >
            ★
          </span>
        </label>
      ))}
    </div>
  </fieldset>

  {/* Review Title - Second */}
  <label className="mt-4 block text-sm font-medium text-slate-700">
    Review title

    <input
      required
      maxLength={120}
      value={reviewForm.title}
      onChange={(event) =>
        setReviewForm((previous) => ({
          ...previous,
          title: event.target.value,
        }))
      }
      className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 outline-none focus:border-blue-500"
      placeholder="Summarise your experience"
    />
  </label>

  {/* Review Description - Third */}
  <label className="mt-4 block text-sm font-medium text-slate-700">
    Review

    <textarea
      required
      maxLength={2000}
      rows={4}
      value={reviewForm.description}
      onChange={(event) =>
        setReviewForm((previous) => ({
          ...previous,
          description: event.target.value,
        }))
      }
      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-blue-500"
      placeholder="What did you like about this product?"
    />
  </label>

  {/* Submit */}
  <button
    type="submit"
    disabled={isSavingReview}
    className="mt-4 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
  >
    {isSavingReview
      ? "Saving…"
      : reviewData.currentUserReview
        ? "Update review"
        : "Submit review"}
  </button>
</form>

                )}
                    {isCustomer && !isLoadingReviews && !reviewError && <>
                      <div className="store-review-toolbar"><h3>{reviewFilter ? `${reviewFilter}-star reviews` : "Customer opinions"}</h3><label>Sort by <select value={reviewSort} onChange={(event) => setReviewSort(event.target.value)}><option value="recent">Most recent</option><option value="highest">Highest rated</option><option value="lowest">Lowest rated</option></select></label></div>
                      {reviewFilter > 0 && <button type="button" className="store-text-link" onClick={() => setReviewFilter(0)}>Show all reviews &times;</button>}
                      {(reviewData?.reviews || []).filter((review) => !reviewFilter || Number(review.rating) === reviewFilter).sort((a, b) => reviewSort === "highest" ? b.rating - a.rating : reviewSort === "lowest" ? a.rating - b.rating : new Date(b.createdDt) - new Date(a.createdDt)).map((review) => (
                        <article key={review.reviewId} className="store-review-card">
                          <div className="store-review-author"><span className="store-review-avatar" aria-hidden="true">V</span><span>Villpo customer<small>{review.reviewerLabel}</small></span></div>
                          <div className="store-review-title"><RatingStars rating={review.rating} /><h4>{review.title}</h4></div>
                          <p className="store-review-date">Reviewed on {formatDateTime(review.modifiedDt || review.createdDt)}</p>
                          <p className="store-review-body">{review.description}</p>
                        </article>
                      ))}
                      {!(reviewData?.reviews || []).some((review) => !reviewFilter || Number(review.rating) === reviewFilter) && <div className="store-review-empty"><h3>{reviewFilter ? "No reviews with this rating yet" : "Be the first to share your experience"}</h3><p>{reviewFilter ? "Choose another star rating or view all reviews." : "Your experience can help someone with their next build."}</p></div>}
                    </>}
                  </div>
                </div>
              </section>
            )}

            </div>

            {relatedProducts.length > 0 && (
              <section className="mt-14">
                <div className="mb-6">
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-widest text-violet-500">
                    You may also like
                  </p>
                  <h2 className="text-2xl font-bold text-slate-900">
                    Related Products
                  </h2>
                </div>
                <div className="store-product-grid">
                  {relatedProducts.map((item) => (
                    <ProductCard
                      key={`related-${item.productId}`}
                      product={item}
                      onAddToCart={isAdmin ? undefined : handleAddToCart}
                      isAddingToCart={isMutatingCart}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-200 py-16 text-center">
            <p className="text-slate-400">Product not found.</p>
            <button
              type="button"
              onClick={handleBack}
              className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Go Back
            </button>
          </div>
        )}
      </Main>

      {!isAdmin && <StoreFooter />}
    </div>
  );
};

export default ProductDetailView;
