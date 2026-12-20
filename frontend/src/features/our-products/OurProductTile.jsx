import { Link } from 'react-router-dom';
import ProductImage from '../client/components/ProductImage';
import StoreIcon from '../client/components/StoreIcon';
import { imageSrc, money, savePercent } from './model';
import { ourProductPath } from '../../core/utils/slug';
import './ourProducts.css';

/** A store product card for an Our Product, used in the gallery, on the home page and in "More from us". */
export default function OurProductTile({ item, variant }) {
  // With a variant, the tile shows that one option (its photo, price and stock) and opens the page on it.
  const base = item.product;
  const label = variant?.values?.length ? variant.values.join(' / ') : '';
  const p = variant ? { ...base, ...variant, name: label ? `${base.name} – ${label}` : base.name, priceVaries: false,
    isActive: variant.isActive !== false } : base;
  const url = `${ourProductPath(item)}${variant ? `?variant=${variant.productId}` : ''}`;
  const comingSoon = Boolean(item.comingSoon);
  const inStock = Boolean(p.isActive) && Number(p.stockQuantity) > 0;
  const rating = Number(p.averageRating || 0), reviewCount = Number(p.reviewCount || 0);
  const save = savePercent(p.price, p.maxPrice);
  const choices = variant ? '' : (item.options || []).map(o => `${o.values.length} ${o.name.toLowerCase()}${o.values.length === 1 ? '' : 's'}`).join(' · ');
  const photo = variant?.image || item.mainImage;
  return <article className="store-product-card op-card">
    <Link to={url} className="store-card-image relative" aria-label={`View ${p.name}${inStock ? '' : ', no stock'}`}>
      <ProductImage src={imageSrc(photo, 'medium')} alt={p.name} width="400" height="400" className={inStock ? '' : 'opacity-40 grayscale'} />
      {save > 0 && <span className="store-discount">−{save}%</span>}
      <span className="op-card-badge">{comingSoon ? 'Coming soon' : 'In-house'}</span>
    </Link>
    <div className="store-card-body">
      <p className="store-card-category">Our product{item.developers?.length ? ` · by ${item.developers[0]}` : ''}</p>
      <Link to={url} className="store-card-title"><h3>{p.name}</h3></Link>
      <div className="store-card-social-proof" aria-label={`${rating.toFixed(1)} out of 5 stars from ${reviewCount} reviews`}>
        <span className="store-card-rating" aria-hidden="true">★</span>
        <strong>{reviewCount ? rating.toFixed(1) : 'New'}</strong>
        <span>{reviewCount ? `${reviewCount} review${reviewCount === 1 ? '' : 's'}` : 'No reviews yet'}</span>
      </div>
      <p className="store-card-purchases">{choices || `${Number(p.purchaserCount || 0)} purchased`}</p>
      <div className="store-card-bottom">
        <div className="store-card-price">
          {p.price != null
            ? <strong>{p.priceVaries ? <small className="op-from">From </small> : null}{money(p.price)}</strong>
            : <strong>Price to be announced</strong>}
          {p.price != null && Number(p.maxPrice) > Number(p.price) && <del>{money(p.maxPrice)}</del>}
        </div>
        <p className={`store-stock ${inStock && !comingSoon ? '' : 'is-unavailable'}`}><span />{comingSoon ? 'Coming soon' : inStock ? 'In stock' : 'Out of stock'}</p>
        <Link to={url} className="store-add-button">{choices ? 'Choose options' : 'View product'} <StoreIcon name="arrow" /></Link>
      </div>
    </div>
  </article>;
}
