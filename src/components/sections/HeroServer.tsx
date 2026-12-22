import { useEffect, useRef, useState } from 'react';
import type { ServerScene } from './serverScene';

/** The 3D server needs room, a cursor to answer to, and a visitor who is fine with motion. */
const WANTS_3D = '(min-width: 701px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

const savesData = () =>
  (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/**
 * The hero's server. The picture shows first and stays for phones, reduced motion and browsers
 * without WebGL; elsewhere a 3D version, loaded once the page is idle, fades in over it.
 */
export function HeroServer() {
  const boxRef = useRef<HTMLDivElement>(null);
  const [wanted, setWanted] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const query = window.matchMedia?.(WANTS_3D);
    if (!query) return undefined;
    const update = () => setWanted(query.matches && !savesData());
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const box = boxRef.current;
    if (!wanted || !box) return undefined;

    let cancelled = false;
    let stop = () => {};
    const start = async () => {
      const { createServerScene } = await import('./serverScene');
      if (cancelled) return;
      // A fresh canvas each time: a disposed one can't get a new WebGL context reliably
      const canvas = document.createElement('canvas');
      canvas.className = 'hero-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      box.append(canvas);
      let scene: ServerScene;
      try {
        scene = createServerScene(canvas, box.clientWidth, box.clientHeight, () => stop());
      } catch {
        canvas.remove();
        return;
      }

      let inView = true;
      const sync = () => scene.setRunning(inView && !document.hidden);
      const visibility = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        sync();
      });
      const size = new ResizeObserver(() => scene.resize(box.clientWidth, box.clientHeight));
      const onMove = (event: PointerEvent) => {
        const { left, top, width, height } = box.getBoundingClientRect();
        const x = event.clientX - left - width / 2;
        const y = event.clientY - top - height / 2;
        const over = Math.abs(x) < width * 0.4 && Math.abs(y) < height * 0.45;
        scene.point((x / window.innerWidth) * 2, (y / window.innerHeight) * 2, over);
      };
      const onLeave = () => scene.point(0, 0, false);
      const onLost = () => stop();

      visibility.observe(box);
      size.observe(box);
      document.addEventListener('visibilitychange', sync);
      window.addEventListener('pointermove', onMove, { passive: true });
      document.documentElement.addEventListener('pointerleave', onLeave);
      canvas.addEventListener('webglcontextlost', onLost);
      stop = () => {
        stop = () => {};
        visibility.disconnect();
        size.disconnect();
        document.removeEventListener('visibilitychange', sync);
        window.removeEventListener('pointermove', onMove);
        document.documentElement.removeEventListener('pointerleave', onLeave);
        canvas.removeEventListener('webglcontextlost', onLost);
        scene.dispose();
        canvas.remove();
        setReady(false);
      };
      setReady(true);
    };

    // If the download fails, the picture simply stays
    const begin = () => void start().catch(() => {});
    const idle = typeof window.requestIdleCallback === 'function';
    const handle = idle ? window.requestIdleCallback(begin, { timeout: 2000 }) : window.setTimeout(begin, 300);
    return () => {
      cancelled = true;
      if (idle) window.cancelIdleCallback(handle);
      else window.clearTimeout(handle);
      stop();
    };
  }, [wanted]);

  return (
    <div className="hero-art" data-reveal="">
      <div ref={boxRef} className="hero-server" data-ready={ready || undefined}>
        <img src={import.meta.env.BASE_URL + 'hero-server.webp'} alt="" />
      </div>
    </div>
  );
}
