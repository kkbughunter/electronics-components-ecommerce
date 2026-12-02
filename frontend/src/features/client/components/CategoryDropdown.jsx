import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import categoryApi from "../../../core/api/categoryApi";
import StoreIcon from "./StoreIcon";

export default function CategoryDropdown({ home }) {
  const [open, setOpen] = useState(false);
  const [expandedPath, setExpandedPath] = useState([]);
  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState("loading");
  const root = useRef(null);
  const trigger = useRef(null);
  const location = useLocation();
  const validCategories = categories.filter(item => item.categoryId != null && item.categoryName);
  const categoryIds = new Set(validCategories.map(item => String(item.categoryId)));
  const childrenOf = (id) => validCategories.filter(item => id === null
    ? item.parentCategoryId == null || !categoryIds.has(String(item.parentCategoryId))
    : String(item.parentCategoryId) === String(id));
  const closeMenu = () => { setOpen(false); setExpandedPath([]); };

  const desktopColumns = [{ items: childrenOf(null), ancestors: [], parentId: null }];
  for (const id of expandedPath) {
    const previous = desktopColumns[desktopColumns.length - 1];
    if (!previous.items.some(item => String(item.categoryId) === id)) break;
    const ancestors = [...previous.ancestors, id];
    const items = childrenOf(id).filter(item => !ancestors.includes(String(item.categoryId)));
    if (!items.length) break;
    desktopColumns.push({ items, ancestors, parentId: id });
  }

  const renderCategories = (items, depth = 0, ancestors = [], horizontal = false) => (
    <ul className={depth && !horizontal ? "ml-4 border-l border-slate-200" : ""}>
      {items.filter(item => !ancestors.includes(String(item.categoryId))).map(item => {
        const id = String(item.categoryId);
        const children = childrenOf(id).filter(child => ![...ancestors, id].includes(String(child.categoryId)));
        const expanded = expandedPath[depth] === id;
        const expand = () => setExpandedPath(path => [...path.slice(0, depth), id]);
        return <li key={id}>
          <div className={`flex items-center hover:bg-blue-50 ${expanded ? "bg-blue-50" : ""}`} onPointerEnter={event => { if (horizontal && event.pointerType === "mouse") expand(); }}>
            <Link className="min-w-0 flex-1" to={`${home}?category=${encodeURIComponent(id)}#products`} aria-current={new URLSearchParams(location.search).get("category") === id ? "page" : undefined} onClick={closeMenu}>
              {item.categoryName}
            </Link>
            {children.length > 0 && <button type="button" aria-label={`${expanded ? "Collapse" : "Expand"} ${item.categoryName}`} aria-expanded={expanded} aria-controls={`category-children-${id}${horizontal ? "-desktop" : ""}`} onClick={() => expanded ? setExpandedPath(path => path.slice(0, depth)) : expand()} className="mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-600 hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-blue-500">
              <span className={`transition-transform ${expanded && !horizontal ? "rotate-90" : ""}`}><StoreIcon name="chevron" /></span>
            </button>}
          </div>
          {!horizontal && children.length > 0 && expanded && <div id={`category-children-${id}`}>{renderCategories(children, depth + 1, [...ancestors, id])}</div>}
        </li>;
      })}
    </ul>
  );

  useEffect(() => {
    let active = true;
    categoryApi.getAllCategories().then((response) => {
      if (!active) return;
      setCategories(Array.isArray(response?.data?.data) ? response.data.data : []);
      setStatus("ready");
    }).catch(() => { if (active) setStatus("error"); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event) => {
      if (!root.current?.contains(event.target)) { setOpen(false); setExpandedPath([]); }
    };
    const escape = (event) => {
      if (event.key === "Escape") { setOpen(false); setExpandedPath([]); trigger.current?.focus(); }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div className="store-category-dropdown static! lg:relative!" ref={root}
      onPointerEnter={event => { if (event.pointerType === "mouse" && window.matchMedia("(min-width: 1024px)").matches) setOpen(true); }}
      onPointerLeave={event => { if (event.pointerType === "mouse" && !event.currentTarget.contains(document.activeElement)) closeMenu(); }}
      onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) closeMenu();
    }}>
      <button ref={trigger} type="button" className="store-category-trigger" aria-expanded={open} aria-controls="store-category-menu" onClick={() => setOpen(!open)}>
        <StoreIcon name="grid" /> All categories <StoreIcon name="chevron" className={open ? "is-open" : ""} />
      </button>
      {open && <div id="store-category-menu" className="store-category-menu left-3! max-h-[min(60dvh,480px)]! w-[calc(100vw-24px)]! overscroll-contain lg:left-0! lg:w-max! lg:max-w-[calc(100vw-96px)]! lg:max-h-none! lg:overflow-hidden!">
        <Link className="store-menu-all" to={`${home}#products`} aria-current={!new URLSearchParams(location.search).has("category") ? "page" : undefined} onClick={() => setOpen(false)}>All Products <StoreIcon name="arrow" /></Link>
        {status === "loading" && <p role="status">Loading categories…</p>}
        {status === "error" && <p role="status">Categories are unavailable. Browse all products below.</p>}
        {status === "ready" && !categories.length && <p>New collections are on their way.</p>}
        <div className="lg:hidden">{renderCategories(childrenOf(null))}</div>
        <div className="hidden divide-x divide-slate-200 overflow-x-auto lg:flex">
          {desktopColumns.map((column, depth) => (
            <div key={column.parentId || "root"} id={column.parentId ? `category-children-${column.parentId}-desktop` : undefined} className="max-h-[55vh] w-64 shrink-0 overflow-y-auto py-1">
              {renderCategories(column.items, depth, column.ancestors, true)}
            </div>
          ))}
        </div>
      </div>}
    </div>
  );
}
