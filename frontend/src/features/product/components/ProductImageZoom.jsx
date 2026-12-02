import { useState } from "react";
import ProductImage from "../../client/components/ProductImage";

export default function ProductImageZoom({ src, alt }) {
  const [zoom, setZoom] = useState(null);

  const move = (event) => {
    if (event.pointerType === "touch" || !window.matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine)").matches) return;
    const image = event.currentTarget.querySelector("img");
    if (!image?.naturalWidth) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const scale = Math.min(rect.width / image.naturalWidth, rect.height / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    const left = (rect.width - width) / 2;
    const top = (rect.height - height) / 2;
    const x = event.clientX - rect.left - left;
    const y = event.clientY - rect.top - top;
    if (x < 0 || y < 0 || x > width || y > height) {
      setZoom(null);
      return;
    }
    const lensWidth = Math.min(width, rect.width / 2.5);
    const lensHeight = Math.min(height, rect.height / 2.5);
    setZoom({ width, height, left, top, lensWidth, lensHeight,
      x: Math.max(0, Math.min(width - lensWidth, x - lensWidth / 2)),
      y: Math.max(0, Math.min(height - lensHeight, y - lensHeight / 2)),
    });
  };

  return (
    <div className="absolute inset-0 h-full w-full [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:cursor-crosshair" onPointerMove={move} onPointerLeave={() => setZoom(null)} onPointerCancel={() => setZoom(null)}>
      <ProductImage src={src} alt={alt} loading="eager" className="h-full w-full rounded-[inherit] object-contain object-center" />
      {zoom && <>
        <span data-zoom-lens aria-hidden="true" className="pointer-events-none absolute hidden border border-blue-500 bg-blue-500/20 [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:block" style={{ left: zoom.left + zoom.x, top: zoom.top + zoom.y, width: zoom.lensWidth, height: zoom.lensHeight }} />
        <div aria-hidden="true" className="pointer-events-none absolute top-0 left-[calc(100%+55px)] z-30 hidden h-full w-full overflow-hidden rounded-xl border border-[#dfe4ec] bg-white shadow-[0_8px_28px_#17243b26] [@media(min-width:1024px)_and_(hover:hover)_and_(pointer:fine)]:block">
          <img className="absolute max-w-none" src={src} alt="" style={{ width: zoom.width * 2.5, height: zoom.height * 2.5, left: -zoom.x * 2.5, top: -zoom.y * 2.5 }} />
        </div>
      </>}
    </div>
  );
}
