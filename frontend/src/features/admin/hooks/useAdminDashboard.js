import { useCallback, useEffect, useMemo, useState } from "react";
import categoryApi from "../../../core/api/categoryApi";
import productApi from "../../../core/api/productApi";
import getApiErrorMessage from "../../../core/utils/apiError";

import { createProductWithImages } from "../utils/createProduct";
import { EMPTY_PRODUCT_FILTERS, toProductQueryParams } from "../utils/productFilters";

const initialFilters = {
  q: "",
  page: 0,
  size: 20,
  sort: "",
  ...EMPTY_PRODUCT_FILTERS,
};

const initialCreateForm = {
  hsnCode: "",
  vendorId: "",
  vendorProductName: "",
  vendorUnit: "PCS",
  piecesPerUnit: "1",
  purchaseUnitPrice: "",
  name: "",
  description: "",
  price: "",
  maxPrice: "",
  gstPercentage: "",
  stockQuantity: "",
  widthCm: "",
  heightCm: "",
  weightKg: "",
  productTag: "",
  categoryId: "",
  isActive: true,
};

const useAdminDashboard = () => {
  const [filters, setFilters] = useState(initialFilters);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [vendorError, setVendorError] = useState("");
  const [isLoadingVendors, setIsLoadingVendors] = useState(true);
  useEffect(() => {
    productApi.getCreationVendors().then(response => setVendors(response?.data?.data || []))
      .catch(err => setVendorError(getApiErrorMessage(err, "Unable to load active vendors.")))
      .finally(() => setIsLoadingVendors(false));
  }, []);
  const [pageMeta, setPageMeta] = useState({
    page: 0,
    size: 20,
    totalElements: 0,
    totalPages: 0,
    first: true,
    last: true,
  });
  const [createForm, setCreateForm] = useState(initialCreateForm);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [isLoadingCategories, setIsLoadingCategories] = useState(false);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [updatingMaxPriceProductId, setUpdatingMaxPriceProductId] = useState(null);
  const [updatingTagProductId, setUpdatingTagProductId] = useState(null);
  const [createFiles, setCreateFiles] = useState([]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const fetchProducts = useCallback(async (nextFilters) => {
    setIsLoadingProducts(true);
    setError("");

    try {
      const response = await productApi.getAdminProducts(toProductQueryParams(nextFilters));
      const pageData = response?.data?.data || {};
      setProducts(pageData.content || []);
      setPageMeta({
        page: pageData.page ?? nextFilters.page,
        size: pageData.size ?? nextFilters.size,
        totalElements: pageData.totalElements ?? 0,
        totalPages: pageData.totalPages ?? 0,
        first: pageData.first ?? true,
        last: pageData.last ?? true,
      });
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to fetch products."));
      setProducts([]);
    } finally {
      setIsLoadingProducts(false);
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    setIsLoadingCategories(true);
    try {
      const response = await categoryApi.getAllCategories();
      const raw = response?.data?.data || [];
      const normalized = raw
        .map((item) => ({
          categoryId: item?.categoryId,
          categoryName: item?.categoryName,
        }))
        .filter((item) => item.categoryId && item.categoryName);
      setCategories(normalized);
    } catch {
      setCategories([]);
    } finally {
      setIsLoadingCategories(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts(filters);
  }, [fetchProducts, filters]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const dashboardStats = useMemo(() => {
    const activeCount = products.filter((item) => item?.isActive).length;
    const inactiveCount = products.length - activeCount;
    const outOfStock = products.filter((item) => Number(item?.stockQuantity || 0) <= 0).length;
    const lowStock = products.filter((item) => {
      const stock = Number(item?.stockQuantity || 0);
      return stock > 0 && stock <= 5;
    }).length;

    return {
      totalProducts: pageMeta.totalElements,
      activeCount,
      inactiveCount,
      outOfStock,
      lowStock,
    };
  }, [pageMeta.totalElements, products]);

  const updateSearch = (q) => {
    setFilters((prev) => ({
      ...prev,
      q,
      page: 0,
    }));
  };

  const applyProductFilters = (nextFilters) => {
    setFilters((prev) => ({
      ...prev,
      ...nextFilters,
      page: 0,
    }));
  };

  const updateSort = (sort) => {
    setFilters((prev) => ({
      ...prev,
      sort,
      page: 0,
    }));
  };

  const goToPage = (page) => {
    setFilters((prev) => ({
      ...prev,
      page,
    }));
  };

  const refreshProducts = () => {
    fetchProducts(filters);
  };

  const handleCreateFormChange = (event) => {
    const { name, value, type, checked } = event.target;
    if (error || success) {
      setError("");
      setSuccess("");
    }

    setCreateForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleCreateFilesChange = (event) => {
    setCreateFiles(Array.from(event.target.files || []));
    if (error || success) {
      setError("");
      setSuccess("");
    }
  };

  const createProduct = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    setIsCreatingProduct(true);

    try {
      if (!createFiles.length) {
        setError("Please upload at least one product image.");
        setIsCreatingProduct(false);
        return;
      }

      const perPieceCost = Number(createForm.purchaseUnitPrice) / Number(createForm.piecesPerUnit);
      if (!Number.isFinite(perPieceCost) || Number(createForm.price) <= perPieceCost) {
        throw new Error("Selling price must be strictly above purchase cost per piece.");
      }
      const createPayload = {
        hsnCode: createForm.hsnCode.trim(),
        vendorId: Number(createForm.vendorId),
        vendorProductName: createForm.vendorProductName.trim(),
        vendorUnit: createForm.vendorUnit.trim(),
        piecesPerUnit: Number(createForm.piecesPerUnit),
        purchaseUnitPrice: Number(createForm.purchaseUnitPrice),
        name: createForm.name.trim(),
        description: createForm.description.trim() || null,
        price: Number(createForm.price),
        maxPrice: createForm.maxPrice ? Number(createForm.maxPrice) : Number(createForm.price),
        gstPercentage: Number(createForm.gstPercentage),
        stockQuantity: Number(createForm.stockQuantity),
        widthCm: Number(createForm.widthCm),
        heightCm: Number(createForm.heightCm),
        weightKg: Number(createForm.weightKg),
        mainImageUploadId: null,
        productTag: createForm.productTag || null,
        categoryId: createForm.categoryId ? Number(createForm.categoryId) : null,
        isActive: Boolean(createForm.isActive),
      };

      await createProductWithImages(productApi, createPayload, createFiles, createForm.isActive);

      setSuccess(
        createFiles.length
          ? (createForm.isActive ? "Product created, images uploaded, and product activated." : "Product saved inactive with its images.")
          : "Product created successfully.",
      );
      setCreateForm({
        ...initialCreateForm,
        categoryId: createForm.categoryId,
      });
      setCreateFiles([]);
      refreshProducts();
      fetchCategories();
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to create product."));
    } finally {
      setIsCreatingProduct(false);
    }
  };

  const updateProductMaxPrice = async (product, nextMaxPriceRaw) => {
    if (!product?.productId) {
      return;
    }

    const parsedMaxPrice = Number(nextMaxPriceRaw);
    const parsedPrice = Number(product?.price);
    const parsedGstPercentage = Number(product?.gstPercentage);
    const parsedStockQuantity = Number(product?.stockQuantity);
    const parsedWidthCm = Number(product?.widthCm);
    const parsedHeightCm = Number(product?.heightCm);
    const parsedWeightKg = Number(product?.weightKg);
    if (!Number.isFinite(parsedMaxPrice) || parsedMaxPrice < 0) {
      setError("Max price must be a non-negative number.");
      setSuccess("");
      return;
    }
    if (!Number.isFinite(parsedPrice)) {
      setError("Current product price is invalid. Please refresh and try again.");
      setSuccess("");
      return;
    }
    if (parsedMaxPrice < parsedPrice) {
      setError("Max price must be greater than or equal to price.");
      setSuccess("");
      return;
    }
    if (!Number.isFinite(parsedGstPercentage) || parsedGstPercentage < 0 || parsedGstPercentage > 100) {
      setError("Current GST % is invalid. Please refresh and try again.");
      setSuccess("");
      return;
    }
    if (!Number.isInteger(parsedStockQuantity) || parsedStockQuantity < 0) {
      setError("Current stock quantity is invalid. Please refresh and try again.");
      setSuccess("");
      return;
    }
    if (!Number.isFinite(parsedWidthCm) || parsedWidthCm < 0) {
      setError("Current width is invalid. Please refresh and try again.");
      setSuccess("");
      return;
    }
    if (!Number.isFinite(parsedHeightCm) || parsedHeightCm < 0) {
      setError("Current height is invalid. Please refresh and try again.");
      setSuccess("");
      return;
    }
    if (!Number.isFinite(parsedWeightKg) || parsedWeightKg < 0) {
      setError("Current weight is invalid. Please refresh and try again.");
      setSuccess("");
      return;
    }

    setError("");
    setSuccess("");
    setUpdatingMaxPriceProductId(product.productId);

    try {
      const payload = {
        name: product?.name?.trim() || "",
        description: product?.description?.trim() || null,
        price: parsedPrice,
        maxPrice: parsedMaxPrice,
        gstPercentage: parsedGstPercentage,
        stockQuantity: parsedStockQuantity,
        expectedStockQuantity: Number(product.stockQuantity),
        widthCm: parsedWidthCm,
        heightCm: parsedHeightCm,
        weightKg: parsedWeightKg,
        mainImageUploadId: product?.mainImageUploadId?.trim() || null,
        productTag: product?.productTag || null,
        categoryId: product?.categoryId ? Number(product.categoryId) : null,
      };
      await productApi.updateProduct(product.productId, payload);
      setSuccess(`Max price updated for "${product.name}".`);
      refreshProducts();
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to update max price."));
    } finally {
      setUpdatingMaxPriceProductId(null);
    }
  };

  const updateProductTag = async (product, nextTag) => {
    if (!product?.productId) {
      return;
    }

    const parsedPrice = Number(product?.price);
    const parsedMaxPrice = Number(product?.maxPrice ?? product?.price);
    const parsedGstPercentage = Number(product?.gstPercentage);
    const parsedStockQuantity = Number(product?.stockQuantity);
    const parsedWidthCm = Number(product?.widthCm);
    const parsedHeightCm = Number(product?.heightCm);
    const parsedWeightKg = Number(product?.weightKg);
    if (!Number.isFinite(parsedPrice) || !Number.isFinite(parsedMaxPrice)) {
      setError("Current price values are invalid. Please refresh and try again.");
      setSuccess("");
      return;
    }
    if (!Number.isFinite(parsedGstPercentage) || parsedGstPercentage < 0 || parsedGstPercentage > 100) {
      setError("Current GST % is invalid. Please refresh and try again.");
      setSuccess("");
      return;
    }
    if (!Number.isInteger(parsedStockQuantity) || parsedStockQuantity < 0) {
      setError("Current stock quantity is invalid. Please refresh and try again.");
      setSuccess("");
      return;
    }
    if (!Number.isFinite(parsedWidthCm) || parsedWidthCm < 0) {
      setError("Current width is invalid. Please refresh and try again.");
      setSuccess("");
      return;
    }
    if (!Number.isFinite(parsedHeightCm) || parsedHeightCm < 0) {
      setError("Current height is invalid. Please refresh and try again.");
      setSuccess("");
      return;
    }
    if (!Number.isFinite(parsedWeightKg) || parsedWeightKg < 0) {
      setError("Current weight is invalid. Please refresh and try again.");
      setSuccess("");
      return;
    }

    setError("");
    setSuccess("");
    setUpdatingTagProductId(product.productId);

    try {
      const payload = {
        name: product?.name?.trim() || "",
        description: product?.description?.trim() || null,
        price: parsedPrice,
        maxPrice: parsedMaxPrice,
        gstPercentage: parsedGstPercentage,
        stockQuantity: parsedStockQuantity,
        expectedStockQuantity: Number(product.stockQuantity),
        widthCm: parsedWidthCm,
        heightCm: parsedHeightCm,
        weightKg: parsedWeightKg,
        mainImageUploadId: product?.mainImageUploadId?.trim() || null,
        productTag: nextTag || null,
        categoryId: product?.categoryId ? Number(product.categoryId) : null,
      };
      await productApi.updateProduct(product.productId, payload);
      setSuccess(`Tag updated for "${product.name}".`);
      refreshProducts();
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to update product tag."));
    } finally {
      setUpdatingTagProductId(null);
    }
  };

  return {
    filters,
    products,
    categories,
    vendors,
    vendorError,
    isLoadingVendors,
    pageMeta,
    createForm,
    dashboardStats,
    isLoadingProducts,
    isLoadingCategories,
    isCreatingProduct,
    updatingMaxPriceProductId,
    updatingTagProductId,
    createFiles,
    error,
    success,
    updateSearch,
    updateSort,
    applyProductFilters,
    goToPage,
    refreshProducts,
    handleCreateFormChange,
    handleCreateFilesChange,
    createProduct,
    updateProductMaxPrice,
    updateProductTag,
  };
};

export default useAdminDashboard;
