import test from "node:test";
import assert from "node:assert/strict";
import { createProductWithImages } from "./createProduct.js";

const payload = { name: "Board", price: 100, stockQuantity: 5, isActive: true };
test("publishes only after image upload and main image update", async () => {
  const events = [];
  const api = {
    createProduct: async data => { events.push(["create", data.isActive]); return { data: { data: { ...data, productId: 7 } } }; },
    uploadProductImages: async () => { events.push(["upload"]); return { data: { data: [{ uploadId: "image-1" }] } }; },
    updateProduct: async (id, data) => { events.push(["update", id, data.mainImageUploadId]); },
    activateProduct: async id => { events.push(["activate", id]); },
  };
  await createProductWithImages(api, payload, ["image"], true);
  assert.deepEqual(events, [["create", false], ["upload"], ["update", 7, "image-1"], ["activate", 7]]);
});
test("upload failure keeps the saved product inactive and identifies the recoverable draft", async () => {
  let activated = false;
  const api = {
    createProduct: async () => ({ data: { data: { productId: 7 } } }),
    uploadProductImages: async () => { throw new Error("Upload failed"); },
    activateProduct: async () => { activated = true; },
  };
  await assert.rejects(createProductWithImages(api, payload, ["image"], true), /Product #7.*inactive/);
  assert.equal(activated, false);
});
test("empty upload response cannot activate a product", async () => {
  const api = {
    createProduct: async () => ({ data: { data: { productId: 8 } } }),
    uploadProductImages: async () => ({ data: { data: [] } }),
  };
  await assert.rejects(createProductWithImages(api, payload, ["image"], true), /inactive/);
});

test("activation timeout reports an unknown publication status without creating again", async () => {
  let creates = 0;
  const api = {
    createProduct: async () => { creates++; return { data: { data: { productId: 9 } } }; },
    uploadProductImages: async () => ({ data: { data: [{ uploadId: "image-9" }] } }),
    updateProduct: async () => {},
    activateProduct: async () => { throw new Error("Network timeout"); },
  };
  await assert.rejects(createProductWithImages(api, payload, ["image"], true), /Activation could not be confirmed/);
  assert.equal(creates, 1);
});
