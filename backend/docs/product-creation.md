# Product creation and publication

`POST /api/products` remains restricted to SUPER_ADMIN. In addition to catalog pricing, GST, stock and shipping dimensions, new products require a description, categoryId, hsnCode (4, 6 or 8 digits), vendorId, vendorProductName, vendorUnit, piecesPerUnit and purchaseUnitPrice. The selected vendor must be active. Purchase price is per vendor unit; selling price and opening stock are per piece. The server derives per-piece cost to four decimal places and requires selling price to be strictly higher. Supplier mapping, opening inventory and all three cost values are saved in the same transaction.

`GET /api/products/creation-vendors` returns only active vendor IDs and names to ADMIN and SUPER_ADMIN. It does not expose vendor contacts, GST details or existing purchase prices. Existing vendor administration permissions are unchanged.

New products are always saved inactive, including CSV-created products. The interactive form uploads images, saves the first main image, then calls `PATCH /api/products/{id}/activate` if publication was selected. Activation requires HSN, description, category, an owned active main image, a recorded cost below selling price, and an active vendor mapping. If uploading or final setup fails, the form displays the saved inactive product ID. Open that product, upload/select its main image, save changes, then activate it in Product Studio.

The CSV template includes supplier columns for new rows. Existing-product updates still accept older templates and do not modify private supplier details; supplier columns are ignored on those updates. New CSV products remain inactive until their image setup and activation are completed. Existing products already active are not reactivated during a routine CSV update.
