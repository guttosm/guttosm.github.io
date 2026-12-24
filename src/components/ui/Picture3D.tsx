import { useEffect, useRef, useState } from 'react';
import type { CreateScene, PictureScene } from '../../scenes/stage';
import { cx } from '../../utils/cx';
import { sway } from '../../utils/sway';
import { showLoaded } from '../../utils/showLoaded';
import './Picture3D.css';

/** 3D needs a cursor to answer to, and a visitor who is fine with motion. */
const CURSOR_AND_MOTION = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

/** Long enough for the page's entrances to finish. */
const SETTLE_MS = 1300;

const savesData = () =>
  (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

interface Picture3DProps {
  /** The picture of the scene at rest, on a transparent background. Decorative. */
  image: string;
  /** The scene's own first frame, shown instead where the scene can run, if `image` is a different drawing. */
  firstFrame?: string;
  /** Hangs and sways, around this point (a CSS transform-origin). The scene has to sway along. */
  hangsFrom?: string;
  /** Loads the scene. Keep it outside the component, so it stays the same between renders. */
  load: () => Promise<CreateScene>;
  /** Narrowest window that gets the 3D version, in px. */
  minWidth: number;
  className?: string;
  /** "lazy" skips the download where the picture is hidden. */
  loading?: 'lazy';
}

/**
 * A decorative picture that turns into a live 3D scene. The picture shows first and stays for small
 * screens, touch, reduced motion, data saving, and browsers that can't run the scene well; elsewhere
 * the scene is loaded once the page has settled, tried out of sight, and then swapped in: its first
 * frame is the picture, so nothing jumps.
 */
export function Picture3D({ image, firstFrame, hangsFrom, load, minWidth, className, loading }: Picture3DProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const swayingSince = useRef(0);
  const [wanted, setWanted] = useState(false);
  const [ready, setReady] = useState(false);

  const media = `(min-width: ${minWidth}px) and ${CURSOR_AND_MOTION}`;

  // The picture sways from the start, long before the scene is there
  useEffect(() => {
    if (!hangsFrom || !imageRef.current || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    swayingSince.current = performance.now();
    return sway(imageRef.current, swayingSince.current);
  }, [hangsFrom]);

  useEffect(() => {
    const query = window.matchMedia?.(media);
    if (!query) return undefined;
    const update = () => setWanted(query.matches && !savesData());
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, [media]);

  useEffect(() => {
    const box = boxRef.current;
    if (!wanted || !box) return undefined;

    let cancelled = false;
    let stop = () => {};
    const start = async () => {
      const create = await load();
      if (cancelled) return;
      // A fresh canvas each time: a disposed one can't get a new WebGL context reliably
      const canvas = document.createElement('canvas');
      canvas.className = 'picture-3d-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      box.append(canvas);
      let scene: PictureScene;
      // It first runs out of sight, to see if it is smooth enough
      let shown = false;
      try {
        scene = create(canvas, box.clientWidth, box.clientHeight, (smooth) => {
          if (!smooth) return stop();
          shown = true;
          setReady(true);
        }, swayingSince.current);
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
      const locate = (event: PointerEvent) => {
        const { left, top, width, height } = box.getBoundingClientRect();
        const x = event.clientX - left - width / 2;
        const y = event.clientY - top - height / 2;
        return { x: (x / window.innerWidth) * 2, y: (y / window.innerHeight) * 2, u: (x / width) * 2, v: (y / height) * 2 };
      };
      let held = false;
      const onMove = (event: PointerEvent) => {
        if (!shown) return;
        const grabbable = scene.point(locate(event));
        canvas.style.cursor = held ? 'grabbing' : grabbable ? 'grab' : '';
        // Around the object, the canvas lets clicks through to the page
        canvas.style.pointerEvents = held || grabbable ? 'auto' : '';
      };
      const onDown = (event: PointerEvent) => {
        if (!shown || event.button !== 0 || !scene.grab?.(locate(event))) return;
        // Dragging would otherwise select the text around it
        event.preventDefault();
        held = true;
        canvas.setPointerCapture(event.pointerId);
        canvas.style.cursor = 'grabbing';
      };
      const onUp = () => {
        if (!held) return;
        held = false;
        canvas.style.cursor = '';
        scene.release?.();
      };
      const onLeave = () => scene.leave();
      const onLost = () => stop();

      visibility.observe(box);
      size.observe(box);
      document.addEventListener('visibilitychange', sync);
      window.addEventListener('pointermove', onMove, { passive: true });
      document.documentElement.addEventListener('pointerleave', onLeave);
      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('lostpointercapture', onUp);
      canvas.addEventListener('webglcontextlost', onLost);
      stop = () => {
        stop = () => {};
        visibility.disconnect();
        size.disconnect();
        document.removeEventListener('visibilitychange', sync);
        window.removeEventListener('pointermove', onMove);
        document.documentElement.removeEventListener('pointerleave', onLeave);
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('lostpointercapture', onUp);
        canvas.removeEventListener('webglcontextlost', onLost);
        scene.dispose();
        canvas.remove();
        setReady(false);
      };
    };

    // If the download fails, the picture simply stays
    const begin = () => void start().catch(() => {});
    const idle = typeof window.requestIdleCallback === 'function';
    let request = 0;
    // Starting a scene can hold up the page for a moment, so it waits for the boot intro and the entrances
    const settle = () => {
      if (document.documentElement.dataset.booting !== undefined) timer = window.setTimeout(settle, SETTLE_MS);
      else if (idle) request = window.requestIdleCallback(begin, { timeout: 2000 });
      else begin();
    };
    let timer = window.setTimeout(settle, SETTLE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (idle) window.cancelIdleCallback(request);
      stop();
    };
  }, [wanted, load]);

  return (
    <div ref={boxRef} className={cx('picture-3d', className)} data-ready={ready || undefined}>
      <picture>
        {firstFrame && <source media={media} srcSet={firstFrame} />}
        <img
          ref={imageRef}
          src={image}
          alt=""
          loading={loading}
          draggable={false}
          onLoad={showLoaded}
          style={hangsFrom ? { transformOrigin: hangsFrom } : undefined}
        />
      </picture>
    </div>
  );
}
