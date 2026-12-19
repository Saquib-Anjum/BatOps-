import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function NightSky() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const layer = canvas.current;
    const hero = layer?.parentElement;
    const ctx = layer?.getContext("2d");
    if (!layer || !hero || !ctx || paused) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let flock: ReturnType<typeof import("./flock").createFlock> | undefined;
    let requested = false;
    let disposed = false;
    const sparks = Array.from({ length: 86 }, () => ({
      x: Math.random(),
      y: Math.random(),
      depth: 0.2 + Math.random() * 0.8,
    }));
    let frame = 0,
      previous = 0,
      visible = false,
      width = 0,
      height = 0,
      x = 0,
      y = 0,
      dx = 0,
      dy = 0;
    function resize() {
      if (!layer || !ctx) return;
      const scale = Math.min(devicePixelRatio, 2);
      width = layer.clientWidth;
      height = layer.clientHeight;
      layer.width = width * scale;
      layer.height = height * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    }
    function draw(time: number) {
      if (!ctx || !hero) return;
      const step = Math.min(50, time - previous);
      previous = time;
      x += (dx - x) * 0.09;
      y += (dy - y) * 0.09;
      hero.style.setProperty("--sky-x", `${x * 12}px`);
      hero.style.setProperty("--sky-y", `${y * 8}px`);
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#ffe28b";
      for (const spark of sparks) {
        spark.y = (spark.y + 1 - step * 0.000045 * spark.depth) % 1;
        const left =
          spark.x * width +
          Math.sin(time * 0.0007 + spark.x * 20) * 12 +
          x * 36 * spark.depth;
        const top = spark.y * height + y * 24 * spark.depth;
        ctx.globalAlpha =
          spark.depth * (0.55 + 0.3 * Math.sin(time * 0.002 + spark.x * 18));
        ctx.beginPath();
        ctx.arc(left, top, spark.depth * 1.65, 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      flock?.(ctx, width, height, step, x, y);
      frame = requestAnimationFrame(draw);
    }
    function reset() {
      dx = 0;
      dy = 0;
    }
    function move(e: PointerEvent) {
      if (!hero || e.pointerType === "touch" || motion.matches) return;
      const rect = hero.getBoundingClientRect();
      dx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      dy = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    }
    function stop() {
      cancelAnimationFrame(frame);
      ctx?.clearRect(0, 0, width, height);
      hero?.style.removeProperty("--sky-x");
      hero?.style.removeProperty("--sky-y");
    }
    function sync() {
      stop();
      if (visible && !motion.matches && !document.hidden) {
        if (!requested) {
          requested = true;
          void import("./flock")
            .then(({ createFlock }) => {
              if (!disposed) flock = createFlock();
            })
            .catch(() => {
              /* Keep the lightweight spark animation if the optional chunk is unavailable. */
            });
        }
        frame = requestAnimationFrame(draw);
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    const size = new ResizeObserver(resize);
    size.observe(layer);
    observer.observe(hero);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    hero.addEventListener("pointermove", move);
    hero.addEventListener("pointerleave", reset);
    return () => {
      disposed = true;
      stop();
      observer.disconnect();
      size.disconnect();
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", reset);
    };
  }, [paused]);
  return (
    <>
      <canvas ref={canvas} className="sparks" />
      <button
        type="button"
        className="sky-control alt"
        aria-label={paused ? "Play animation" : "Pause animation"}
        onClick={() => setPaused(!paused)}
      >
        {paused ? <Play /> : <Pause />}
      </button>
    </>
  );
}
