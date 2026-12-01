import "./OriginTabs.css";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { getOriginScrollState } from "./helper/originTabsScroll";

export default function OriginTabs({
  origins,
  hasUnknown,
  value,
  onChange,
  loading,
  error,
  onRetry,
}) {
  const listRef = useRef(null);
  const [scrollState, setScrollState] = useState({ overflow: false, canLeft: false, canRight: false });
  const items = [
    { value: "", label: "ALL" },
    ...origins.map((origin) => ({ value: origin, label: origin })),
    ...(hasUnknown ? [{ value: "__belum_diisi__", label: "Belum diisi" }] : []),
  ];

  useEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;
    function update() {
      const next = getOriginScrollState(list.scrollWidth, list.clientWidth, list.scrollLeft);
      setScrollState((current) =>
        current.overflow === next.overflow && current.canLeft === next.canLeft && current.canRight === next.canRight
          ? current
          : next,
      );
    }
    const observer = new ResizeObserver(update);
    observer.observe(list);
    Array.from(list.children).forEach((child) => observer.observe(child));
    list.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      list.removeEventListener("scroll", update);
    };
  }, [origins, hasUnknown]);

  function scrollTabs(direction) {
    const list = listRef.current;
    if (!list) return;
    list.scrollBy({
      left: direction * list.clientWidth * 0.7,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }

  return (
    <section className="origin-tabs" aria-label="Asal KOP">
      <div className="origin-tabs-heading">
        <span>Asal KOP</span>
        {scrollState.overflow && (
          <div className="origin-tabs-controls" aria-label="Navigasi Asal KOP">
            <button type="button" aria-label="Geser Asal KOP ke kiri" disabled={!scrollState.canLeft} onClick={() => scrollTabs(-1)}>
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <button type="button" aria-label="Geser Asal KOP ke kanan" disabled={!scrollState.canRight} onClick={() => scrollTabs(1)}>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      <div ref={listRef} className="origin-tabs-list" role="group" aria-label="Pilih Asal KOP">
        {items.map((item) => (
          <button
            key={item.value}
            type="button"
            className={value === item.value ? "origin-tabs-item is-active" : "origin-tabs-item"}
            aria-pressed={value === item.value}
            onClick={() => onChange(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {loading && (
        <p className="origin-tabs-message" role="status">
          Memuat Asal KOP...
        </p>
      )}
      {error && (
        <p className="origin-tabs-message" role="alert">
          Gagal memuat Asal KOP.{" "}
          <button type="button" onClick={onRetry}>
            Coba lagi
          </button>
        </p>
      )}
    </section>
  );
}
