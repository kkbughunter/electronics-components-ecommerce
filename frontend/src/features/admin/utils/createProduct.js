export async function createProductWithImages(api, payload, files, publish) {
  if (!files.length) throw new Error("Please upload at least one product image.");
  const response = await api.createProduct({ ...payload, isActive: false });
  const product = response?.data?.data;
  const id = product?.productId;
  if (!id) throw new Error("Create product response missing product id.");
  let activationRequested = false;
  try {
    const uploaded = await api.uploadProductImages(id, files);
    const mainImageUploadId = uploaded?.data?.data?.[0]?.uploadId;
    if (!mainImageUploadId) throw new Error("No image was saved. Upload an image before activating.");
    const { hsnCode: _hsnCode, vendorId: _vendorId, vendorProductName: _vendorProductName,
      vendorUnit: _vendorUnit, piecesPerUnit: _piecesPerUnit, purchaseUnitPrice: _purchaseUnitPrice,
      isActive: _isActive, ...details } = payload;
    await api.updateProduct(id, { ...details, mainImageUploadId, expectedStockQuantity: product.stockQuantity ?? payload.stockQuantity });
    if (publish) {
      activationRequested = true;
      await api.activateProduct(id);
    }
    return product;
  } catch (error) {
    const detail = error?.response?.data?.message || error.message || "Image setup failed.";
    if (activationRequested) throw new Error(`Product #${id} and its images were saved. Activation could not be confirmed; open the product to check its status. ${detail}`);
    throw new Error(`Product #${id} was saved inactive. Open it from Products to finish image setup and activate it. ${detail}`);
  }
}
