import { useEffect, useState } from "react";
import ProductImage from "./ProductImage";
import StoreIcon from "./StoreIcon";

export default function PromotionCarousel({ slides, hero = false, onOpen }) {
    const [index, setIndex] = useState(0);
    const [hovered, setHovered] = useState(false);
    const [focused, setFocused] = useState(false);
    const [reducedMotion, setReducedMotion] = useState(
        () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );

    const current = slides.length ? index % slides.length : 0;

    useEffect(() => {
        const media = window.matchMedia("(prefers-reduced-motion: reduce)");
        const update = () => setReducedMotion(media.matches);

        media.addEventListener("change", update);
        return () => media.removeEventListener("change", update);
    }, []);

    useEffect(() => {
        if (slides.length < 2 || hovered || focused || reducedMotion)
            return;

        const timer = window.setInterval(() => {
            if (!document.hidden) {
                setIndex((value) => (value + 1) % slides.length);
            }
        }, 3000);

        return () => window.clearInterval(timer);
    }, [slides.length, hovered, focused, reducedMotion]);

    if (!slides.length) return null;

    return (
        <section
            className={`store-promotion relative ${
                hero ? "store-promotion-hero" : "store-promotion-campaign"
            }`}
            aria-label={
                hero ? "Featured promotions" : "Collections in the spotlight"
            }
            aria-roledescription="carousel"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            onFocusCapture={() => setFocused(true)}
            onBlurCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                    setFocused(false);
                }
            }}
        >
            <div className="store-promotion-slides">
                {slides.map((slide, position) => (
                    <article
                        key={slide.id}
                        className={`store-promotion-slide ${
                            position === current ? "is-active" : ""
                        }`}
                        aria-hidden={position !== current}
                        inert={position !== current}
                        aria-roledescription="slide"
                        aria-label={`${position + 1} of ${slides.length}`}
                    >
                        {slide.imageUrl && (
                            <ProductImage
                                className="store-promotion-image"
                                src={slide.imageUrl}
                                alt={slide.title || "Promotion"}
                                loading={hero ? "eager" : "lazy"}
                            />
                        )}

                        {slide.ctaLabel && (
                            <div className="absolute bottom-3 left-3 z-10 max-w-[60%] sm:bottom-6 sm:left-6">
                                <button
                                    type="button"
                                    className="store-button"
                                    onClick={() => onOpen(slide.targetUrl)}
                                >
                                    {slide.ctaLabel}
                                    <StoreIcon name="arrow" />
                                </button>
                            </div>
                        )}
                    </article>
                ))}
            </div>

            {slides.length > 1 && (
                <div className="pointer-events-none absolute inset-0 z-20" role="group" aria-label="Promotion controls">
                    <button
                        type="button"
                        aria-label="Previous promotion"
                        className="pointer-events-auto absolute left-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white shadow-sm backdrop-blur-sm transition hover:bg-black/65 sm:left-4 sm:h-11 sm:w-11"
                        onClick={() => setIndex((current + slides.length - 1) % slides.length)}
                    >
                        <StoreIcon name="chevron" className="h-4 w-4 rotate-180" />
                    </button>
                    <span className="absolute bottom-3 right-3 rounded-full bg-black/55 px-3 py-1.5 text-xs font-medium tabular-nums text-white backdrop-blur-sm sm:bottom-6 sm:right-6" aria-label={`Promotion ${current + 1} of ${slides.length}`}>
                        {current + 1}<span aria-hidden="true"> / </span>{slides.length}
                    </span>
                    <button
                        type="button"
                        aria-label="Next promotion"
                        className="pointer-events-auto absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white shadow-sm backdrop-blur-sm transition hover:bg-black/65 sm:right-4 sm:h-11 sm:w-11"
                        onClick={() => setIndex((current + 1) % slides.length)}
                    >
                        <StoreIcon name="chevron" className="h-4 w-4" />
                    </button>
                </div>
            )}
        </section>
    );
}
