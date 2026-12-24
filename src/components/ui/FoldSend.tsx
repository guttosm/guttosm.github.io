import { useEffect, useId, useRef, useState, type MouseEvent } from 'react';
import { DELIVERED, END, frameAt, planeShape, pressSpring, transformOf, type Sizes } from './foldSendMotion';
import './FoldSend.css';

interface FoldSendProps {
  /** Where the message goes: a mailto: address */
  href: string;
  label: string;
  /** Short word beside the check, once the plane has left */
  doneLabel: string;
  /** Read out by screen readers when the mail app opens */
  announcement: string;
}

const FLAT = planeShape(0);

/**
 * A link to an e-mail address that folds its paper plane, throws it off the button and then opens the mail app.
 * With reduced motion, or a modified click, it is an ordinary link.
 */
export function FoldSend({ href, label, doneLabel, announcement }: FoldSendProps) {
  const linkRef = useRef<HTMLAnchorElement>(null);
  /** Set by the effect: starts the show */
  const sendRef = useRef<() => void>(() => {});
  /** The click the button makes itself, when it is time to open the mail app */
  const openingRef = useRef(false);
  const [delivered, setDelivered] = useState(false);
  const trailInk = useId();

  useEffect(() => {
    const link = linkRef.current;
    if (!link) return undefined;
    const part = <T extends Element>(name: string) => link.querySelector<T & ElementCSSInlineStyle>('.fold-send__' + name)!;
    const pill = part<HTMLElement>('pill');
    const column = part<HTMLElement>('label');
    const text = part<HTMLElement>('text');
    const doneText = part<HTMLElement>('text--done');
    const plane = part<HTMLElement>('plane');
    const paper = part<SVGElement>('paper');
    const body = part<SVGPathElement>('body');
    const crease = part<SVGPathElement>('crease');
    const flap = part<SVGPathElement>('flap');
    const trail = part<SVGElement>('trail');
    const check = part<SVGElement>('check');
    const animated = [pill, column, text, doneText, plane, paper, flap, trail, check];

    const spring = pressSpring();
    let sizes: Sizes | null = null;
    let started: number | null = null;
    let pressed = false;
    let last = 0;
    let frame = 0;
    let mailTimer = 0;

    const draw = (time: number, size: Sizes) => {
      const now = frameAt(time, size);
      const done = time >= DELIVERED && now.plane.opacity === 0 && now.check.opacity > 0;

      pill.style.width = now.width + 'px';
      pill.style.left = (size.rest - now.width) / 2 + 'px';
      pill.style.borderRadius = now.radius + 'px';

      column.style.width = now.label.width + 'px';
      column.style.transform = `translateX(${now.label.x}px)`;
      column.style.opacity = String(now.label.opacity);
      column.style.filter = now.label.blur > 0.01 ? `blur(${now.label.blur}px)` : 'none';
      const [shown, hidden] = done ? [doneText, text] : [text, doneText];
      hidden.style.opacity = '0';
      shown.style.opacity = String(now.label.textOpacity);
      shown.style.transform = `translateY(${now.label.textY}px)`;

      const shape = planeShape(now.fold);
      body.setAttribute('d', shape.body);
      crease.setAttribute('d', shape.crease);
      flap.setAttribute('d', shape.flap);
      flap.style.opacity = String(shape.flapOpacity);
      plane.style.transform = transformOf(now.plane.pose);
      plane.style.opacity = String(now.plane.opacity);
      plane.style.setProperty('--outside', now.outside * 100 + '%');
      paper.style.transform = transformOf(now.plane.turn);

      trail.style.opacity = String(now.trail.opacity);
      trail.style.strokeDasharray = `${now.trail.length} 2`;
      trail.style.strokeDashoffset = String(now.trail.offset);

      check.style.opacity = String(now.check.opacity);
      check.style.transform = `scale(${now.check.scale}) rotate(${now.check.rotate}deg)`;
      check.style.strokeDasharray = `${now.check.drawn} 2`;
    };

    const rest = () => {
      started = null;
      sizes = null;
      for (const element of animated) element.removeAttribute('style');
      body.setAttribute('d', FLAT.body);
      crease.setAttribute('d', FLAT.crease);
      flap.setAttribute('d', FLAT.flap);
      link.style.width = '';
      delete link.dataset.sending;
      setDelivered(false);
    };

    const tick = (now: number) => {
      const resting = spring.step(now - last, pressed);
      last = now;
      link.style.transform = resting && !pressed ? '' : `scale(${spring.state.scale})`;
      if (started !== null && sizes) {
        if (now - started >= END) rest();
        else draw(Math.max(0, now - started), sizes);
      }
      frame = !resting || started !== null ? requestAnimationFrame(tick) : 0;
    };

    const wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const press = (event: PointerEvent) => {
      if (event.button !== 0 || prefersReducedMotion()) return;
      pressed = true;
      wake();
    };
    const release = () => {
      if (!pressed) return;
      pressed = false;
      wake();
    };

    sendRef.current = () => {
      if (started !== null) return;
      sizes = { rest: widthOf(link), restLabel: widthOf(column), doneLabel: widthOf(doneText) };
      started = performance.now();
      // Only the pill narrows: the button keeps its place, and so do its neighbours
      link.style.width = sizes.rest + 'px';
      link.dataset.sending = '';
      wake();
      // A timer, so the mail app opens even if the page stops drawing
      mailTimer = window.setTimeout(() => {
        setDelivered(true);
        openingRef.current = true;
        link.click();
        openingRef.current = false;
      }, DELIVERED);
    };

    link.addEventListener('pointerdown', press);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      link.removeEventListener('pointerdown', press);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      cancelAnimationFrame(frame);
      window.clearTimeout(mailTimer);
    };
  }, []);

  const handleClick = (event: MouseEvent) => {
    const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (openingRef.current || modified || prefersReducedMotion()) return;
    event.preventDefault();
    sendRef.current();
  };

  return (
    <span className="fold-send">
      <a ref={linkRef} href={href} className="fold-send__link" aria-label={label} draggable={false} onClick={handleClick}>
        <span className="fold-send__pill" />
        <span className="fold-send__content" aria-hidden="true">
          <span className="fold-send__icon">
            <svg className="fold-send__trail" viewBox="0 0 32 32">
              {/* Light over the button, the page's own ink once outside it */}
              <radialGradient id={trailInk} gradientUnits="userSpaceOnUse" cx="16" cy="16" r="54">
                <stop offset="0.82" className="fold-send__ink-inside" />
                <stop offset="1" className="fold-send__ink-outside" />
              </radialGradient>
              <path pathLength={1} strokeWidth={2} stroke={`url(#${trailInk})`} d="M-6 17Q55 14 148 -114" />
              <path pathLength={1} strokeWidth={1.5} stroke={`url(#${trailInk})`} d="M2 23Q45 22 103 -42" />
            </svg>
            <span className="fold-send__plane">
              <svg className="fold-send__paper" viewBox="0 0 32 32">
                <path className="fold-send__body" d={FLAT.body} />
                <path className="fold-send__crease" d={FLAT.crease} />
                <path className="fold-send__flap" d={FLAT.flap} />
              </svg>
            </span>
            <svg className="fold-send__check" viewBox="0 0 32 32">
              <path pathLength={1} d="M5.5 16L12.5 23L26.5 9" />
            </svg>
          </span>
          <span className="fold-send__label">
            <span className="fold-send__text">{label}</span>
            <span className="fold-send__text fold-send__text--done">{doneLabel}</span>
          </span>
        </span>
      </a>
      <span className="sr-only" role="status">
        {delivered ? announcement : ''}
      </span>
    </span>
  );
}

/** Laid out width, whatever the scale of the button at that moment. */
const widthOf = (element: HTMLElement) => parseFloat(getComputedStyle(element).width) || element.offsetWidth;

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
