import { useEffect, useState } from "react";
import ProductImage from "./ProductImage";
import StoreIcon from "./StoreIcon";

export default function PromotionCarousel({ slides, hero = false, onOpen }) {
    const [index, setIndex] = useState(0);
    const [paused, setPaused] = useState(false);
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
        if (slides.length < 2 || paused || hovered || focused || reducedMotion)
            return;

        const timer = window.setInterval(() => {
            if (!document.hidden) {
                setIndex((value) => (value + 1) % slides.length);
            }
        }, 6000);

        return () => window.clearInterval(timer);
    }, [slides.length, paused, hovered, focused, reducedMotion]);

    if (!slides.length) return null;

    return (
        <section
            className={`store-promotion ${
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
                            <div className="absolute bottom-6 left-6 z-10">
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
                <div className="store-promotion-controls">
                    <button
                        type="button"
                        aria-label="Previous promotion"
                        onClick={() =>
                            setIndex(
                                (current + slides.length - 1) % slides.length,
                            )
                        }
                    >
                        ←
                    </button>

                    {slides.map((slide, position) => (
                        <button
                            key={slide.id}
                            type="button"
                            aria-label={`Show promotion ${position + 1}`}
                            aria-pressed={position === current}
                            onClick={() => setIndex(position)}
                        >
                            {position + 1}
                        </button>
                    ))}

                    <button
                        type="button"
                        aria-label="Next promotion"
                        onClick={() => setIndex((current + 1) % slides.length)}
                    >
                        →
                    </button>

                    {!reducedMotion && (
                        <button
                            type="button"
                            onClick={() => setPaused(!paused)}
                        >
                            {paused ? "Play" : "Pause"}
                        </button>
                    )}
                </div>
            )}
        </section>
    );
}
