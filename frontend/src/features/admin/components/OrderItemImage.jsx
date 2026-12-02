import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import ProductImage from "../../client/components/ProductImage";

export default function OrderItemImage({ thumbnail, preview, name }) {
  const [position, setPosition] = useState(null);

  useEffect(() => {
    if (!position) return;
    const dismiss = () => setPosition(null);
    const onKeyDown = (event) => { if (event.key === "Escape") dismiss(); };
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [position]);

  const show = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const size = Math.min(320, window.innerWidth - 24, window.innerHeight - 24);
    const left = rect.right + 12 + size <= window.innerWidth - 12
      ? rect.right + 12
      : Math.max(12, rect.left - size - 12);
    setPosition({ left, top: Math.max(12, Math.min(rect.top, window.innerHeight - size - 12)), size });
  };

  return <>
    <button type="button" aria-label={`Preview ${name} image`} className="h-12 w-12 shrink-0 cursor-zoom-in rounded-lg border border-slate-200 bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
      onPointerEnter={(event) => { if (event.pointerType === "mouse") show(event); }}
      onPointerLeave={() => setPosition(null)} onPointerCancel={() => setPosition(null)}
      onFocus={show} onBlur={() => setPosition(null)}>
      <ProductImage src={thumbnail} alt={name} className="h-full w-full rounded-lg object-contain" />
    </button>
    {position && createPortal(
      <div aria-hidden="true" className="pointer-events-none fixed z-[100] overflow-hidden rounded-xl border border-slate-200 bg-white p-3 shadow-xl" style={{ left: position.left, top: position.top, width: position.size, height: position.size }}>
        <ProductImage src={preview || thumbnail} alt="" loading="eager" className="h-full w-full object-contain" />
      </div>, document.body,
    )}
  </>;
}
