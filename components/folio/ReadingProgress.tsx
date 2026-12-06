"use client";

import { useEffect } from "react";

/** A 2px deep-green line at the top of the viewport that fills as the reader
 * moves through the element with the given id. Hidden for reduced motion. */
export default function ReadingProgress({ target }: { target: string }) {
  useEffect(() => {
    const el = document.getElementById(target);
    const bar = document.querySelector<HTMLElement>(".qp-progress");
    if (!el || !bar) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      const p = total <= 0 ? 1 : Math.min(1, Math.max(0, -r.top / total));
      bar.style.setProperty("--qp-progress", p.toFixed(4));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [target]);

  return <div className="qp-progress" aria-hidden="true" />;
}
