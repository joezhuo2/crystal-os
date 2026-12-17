import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

const MARGIN = 600;

export function WhenNear({ fallback, children }: { fallback: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(typeof IntersectionObserver === "undefined");

  useLayoutEffect(() => {
    const el = ref.current;
    if (near || !el) return;
    if (el.getBoundingClientRect().top < window.innerHeight + MARGIN) {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setNear(true), { root: el.closest("main"), rootMargin: `${MARGIN}px` });
    observer.observe(el);
    return () => observer.disconnect();
  }, [near]);

  return near ? children : <div ref={ref}>{fallback}</div>;
}
