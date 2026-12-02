import { Link, useLocation } from "react-router-dom";
import ProductImage from "./ProductImage";
import StoreIcon from "./StoreIcon";

export default function CategoryBrowser({ categories, category, loading }) {
  const { pathname } = useLocation();
  const children = categories.filter(item => String(item.parentCategoryId) === String(category?.categoryId));
  const trail = [];
  const visited = new Set();
  let current = category;
  while (current && !visited.has(String(current.categoryId))) {
    visited.add(String(current.categoryId));
    trail.unshift(current);
    current = categories.find(item => String(item.categoryId) === String(current.parentCategoryId));
  }
  const href = id => `${pathname}?category=${encodeURIComponent(id)}#products`;

  if (loading) return <p role="status" className="mb-6 text-sm text-slate-500">Loading subcategories...</p>;
  if (!category) return null;
  return (
    <div className="mb-8">
      <nav aria-label="Category breadcrumb" className="mb-5 text-sm text-slate-500">
        <ol className="flex flex-wrap items-center gap-2">
          <li><Link to={`${pathname}#categories`} className="hover:text-blue-700">All categories</Link></li>
          {trail.map(item => <li key={item.categoryId} className="flex items-center gap-2">
            <span aria-hidden="true">&gt;</span>
            {item === category ? <span aria-current="page" className="font-medium text-slate-900">{item.categoryName}</span> : <Link to={href(item.categoryId)} className="hover:text-blue-700">{item.categoryName}</Link>}
          </li>)}
        </ol>
      </nav>
      {children.length > 0 && <section aria-labelledby="subcategory-heading">
        <h2 id="subcategory-heading" className="mb-1 text-xl font-bold text-slate-900 sm:text-2xl">Explore {category.categoryName}</h2>
        <p className="mb-5 text-sm text-slate-500">Choose a subcategory to find your components.</p>
        <div className="grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-6">
          {children.map(item => <Link key={item.categoryId} to={href(item.categoryId)} className="group flex min-w-0 flex-col items-center gap-3 rounded-lg text-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-500">
            <div className="grid aspect-square w-full max-w-[88px] shrink-0 place-items-center overflow-hidden rounded-full border-4 border-white bg-slate-50 ring-1 ring-slate-200 transition duration-200 group-hover:-translate-y-1 group-hover:ring-blue-300 motion-reduce:transform-none max-[600px]:max-w-20 max-[600px]:border-[3px]">
              {item.categoryImageUrl ? <ProductImage src={item.categoryImageUrl} alt="" className="h-full w-full rounded-full object-cover object-center mix-blend-multiply" /> : <StoreIcon name="chip" className="h-[48%] w-[48%] text-slate-400" />}
            </div>
            <span className="text-xs font-semibold leading-relaxed text-slate-800 group-hover:text-blue-700">{item.categoryName}</span>
          </Link>)}
        </div>
      </section>}
    </div>
  );
}
