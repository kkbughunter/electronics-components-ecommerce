import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import './cardRail.css';

export default function CardRail({ title, eyebrow, href, children }) {
  const id = useId();
  const track = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  useEffect(() => {
    const element = track.current;
    const update = () => setEdges({ start: element.scrollLeft <= 1, end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 1 });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    element.addEventListener('scroll', update, { passive: true });
    return () => { observer.disconnect(); element.removeEventListener('scroll', update); };
  }, [children]);
  const scroll = direction => track.current.scrollBy({
    left: direction * track.current.clientWidth * 0.85,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  });
  return <section className="store-section store-card-rail" aria-labelledby={`${id}-heading`}>
    <div className="store-section-heading">
      <div><p className="store-eyebrow">{eyebrow}</p><h2 id={`${id}-heading`}>{title}</h2></div>
      <div className="store-card-rail-actions">
        <Link to={href} className="store-text-link">View all</Link>
        <button type="button" aria-label={`Scroll ${title} left`} aria-controls={id} disabled={edges.start} onClick={() => scroll(-1)}>←</button>
        <button type="button" aria-label={`Scroll ${title} right`} aria-controls={id} disabled={edges.end} onClick={() => scroll(1)}>→</button>
      </div>
    </div>
    <div id={id} ref={track} className="store-card-rail-track" tabIndex={0} aria-label={`${title} cards`}>{children}</div>
  </section>;
}
