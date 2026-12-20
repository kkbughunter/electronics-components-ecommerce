import { Link, useLocation } from "react-router-dom";
import ProductImage from "./ProductImage";
import StoreIcon from "./StoreIcon";
import { useInnovationLinks } from "../../innovation/InnovationLinks";
import OurProductTile from "../../our-products/OurProductTile";
import useOurProductLinks from "../../our-products/useOurProductLinks";
import { productPath } from "../../../core/utils/slug";

const money = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

export default function ProductCard({
  product,
  onAddToCart,
  isAddingToCart = false,
}) {
  const location = useLocation();
  const innovationLinks = useInnovationLinks();
  const innovationSlug = innovationLinks[product.productId];
  // An in-house product shows as one item (its name, "From" price and options), linking to its own page.
  const ourProduct = useOurProductLinks()[product.productId];
  if (ourProduct && !innovationSlug) return <OurProductTile item={ourProduct} />;
  const price = Number(product?.price || 0);
  const maxPrice = Number(product?.maxPrice || price);
  const discount =
    maxPrice > price ? Math.round(((maxPrice - price) / maxPrice) * 100) : 0;
  const inStock = Number(product?.stockQuantity || 0) > 0;
  const rating = Number(product?.averageRating || 0);
  const reviewCount = Number(product?.reviewCount || 0);
  const purchaserCount = Number(product?.purchaserCount || 0);
  const url = innovationSlug ? `/innovation/${innovationSlug}` : productPath(product);
  const productListLocation = `${location.pathname}${location.search}#products`;
  const linkState = { productListLocation };
  return (
    <article className="store-product-card">
      <Link
        to={url}
        state={linkState}
        className="store-card-image relative"
        aria-label={`View ${product.name}${inStock ? "" : ", no stock"}`}
      >
        <ProductImage
          src={
            product.mediumImageUrl ||
            product.largeImageUrl ||
            product.thumbnailUrl
          }
          alt={product.name}
          width="400"
          height="400"
          className={inStock ? "" : "opacity-40 grayscale"}
        />
        {!inStock && (
          <span className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-slate-900/10">
            <span className="w-full border-y border-slate-400/60 bg-white/90 py-3 text-center text-sm font-bold uppercase tracking-widest text-slate-700">
              No Stock
            </span>
          </span>
        )}
        {discount > 0 && <span className="store-discount">−{discount}%</span>}
      </Link>
      <div className="store-card-body">
        <p className="store-card-category">
          {innovationSlug ? "Innovation · Maker built" : product.categoryName || "Components"}
        </p>
        <Link to={url} state={linkState} className="store-card-title">
          <h3>{product.name || "Product"}</h3>
        </Link>
        <div className="store-card-social-proof" aria-label={`${rating.toFixed(1)} out of 5 stars from ${reviewCount} reviews`}>
          <span className="store-card-rating" aria-hidden="true">★</span>
          <strong>{reviewCount ? rating.toFixed(1) : "New"}</strong>
          <span>{reviewCount ? `${reviewCount} review${reviewCount === 1 ? "" : "s"}` : "No reviews yet"}</span>
        </div>
        <p className="store-card-purchases">{purchaserCount} purchased</p>
        <div className="store-card-bottom">
          <div className="store-card-price">
            <strong>{money(price)}</strong>
            {maxPrice > price && <del>{money(maxPrice)}</del>}
          </div>
          <p className={`store-stock ${inStock ? "" : "is-unavailable"}`}>
            <span />
            {inStock ? "In stock" : "Out of stock"}
          </p>
          {onAddToCart ? (
            <button
              type="button"
              className="store-add-button"
              onClick={() => onAddToCart(product.productId)}
              disabled={!inStock || isAddingToCart}
            >
              <StoreIcon name="plus" />
              {!inStock
                ? "Unavailable"
                : isAddingToCart
                  ? "Adding…"
                  : "Add to cart"}
            </button>
          ) : (
            <Link to={url} state={linkState} className="store-add-button">
              View product <StoreIcon name="arrow" />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
