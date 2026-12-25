import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CreateScene } from '../../scenes/stage';
import { AT_REST, AWAY } from '../../utils/drop';
import { Picture3D } from './Picture3D';

const create = vi.fn<CreateScene>();
const load = () => Promise.resolve<CreateScene>(create);
const Picture = () => <Picture3D image="/server.webp" load={load} minWidth={701} />;
const Badge = ({ down }: { down: boolean }) => (
  <Picture3D image="/server.webp" hangsFrom="50% 0" down={down} load={load} minWidth={701} />
);
const fakeScene = () => ({
  point: vi.fn(() => true),
  leave: vi.fn(),
  grab: vi.fn(() => true),
  release: vi.fn(),
  resize: vi.fn(),
  setRunning: vi.fn(),
  dispose: vi.fn(),
});
/** The scene has run its first frames */
const check = async (smooth: boolean) => {
  await waitFor(() => expect(create).toHaveBeenCalled(), { timeout: 3000 });
  act(() => create.mock.calls[0][3](smooth));
};
const picture = (container: HTMLElement) => container.querySelector('img[src$="server.webp"]');

function allow3D(matches: boolean, reducedMotion = false) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (media) => ({ matches: media.includes('reduce)') ? reducedMotion : matches, media, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList,
  );
}

describe('Picture3D', () => {
  beforeEach(() => {
    class Observer {
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal('IntersectionObserver', Observer);
    vi.stubGlobal('ResizeObserver', Observer);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    create.mockReset();
  });

  it('keeps the picture on phones and for reduced motion', async () => {
    allow3D(false);
    const { container } = render(<Picture />);
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(picture(container)).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it('keeps the picture when the browser cannot draw the scene', async () => {
    allow3D(true);
    create.mockImplementation(() => {
      throw new Error('No WebGL');
    });
    const { container } = render(<Picture />);
    await waitFor(() => expect(create).toHaveBeenCalled(), { timeout: 3000 });
    expect(container.querySelector('canvas')).toBeNull();
    expect(container.querySelector('[data-ready]')).toBeNull();
    expect(picture(container)).toBeInTheDocument();
  });

  it('shows the 3D scene when it is ready and frees it on leaving', async () => {
    allow3D(true);
    const scene = fakeScene();
    create.mockReturnValue(scene);
    const { container, unmount } = render(<Picture />);
    await waitFor(() => expect(container.querySelector('canvas')).toBeInTheDocument(), { timeout: 3000 });
    // Not before it is known to run well
    expect(container.querySelector('[data-ready]')).toBeNull();
    await check(true);
    expect(container.querySelector('[data-ready] canvas')).toBeInTheDocument();
    unmount();
    expect(scene.dispose).toHaveBeenCalledOnce();
  });

  it('never shows a scene that runs slowly', async () => {
    allow3D(true);
    const scene = fakeScene();
    create.mockReturnValue(scene);
    const { container } = render(<Picture />);
    await check(false);
    expect(container.querySelector('canvas')).toBeNull();
    expect(container.querySelector('[data-ready]')).toBeNull();
    expect(scene.dispose).toHaveBeenCalledOnce();
  });

  it('lets go of the scene when the mouse button is released', async () => {
    allow3D(true);
    const scene = fakeScene();
    create.mockReturnValue(scene);
    const { container } = render(<Picture />);
    await check(true);
    const canvas = container.querySelector('canvas')!;
    canvas.setPointerCapture = vi.fn();
    // jsdom has no PointerEvent
    fireEvent(canvas, new MouseEvent('pointerdown', { button: 0 }));
    expect(scene.grab).toHaveBeenCalledOnce();
    expect(canvas.style.cursor).toBe('grabbing');
    fireEvent(canvas, new Event('lostpointercapture'));
    expect(scene.release).toHaveBeenCalledOnce();
  });

  it('drops the picture into the box and pulls it up again', () => {
    vi.useFakeTimers();
    const { container, rerender } = render(<Badge down={false} />);
    const away = () => container.querySelector('[data-away]') !== null;
    expect(away()).toBe(true);
    rerender(<Badge down />);
    expect(away()).toBe(false);
    rerender(<Badge down={false} />);
    // It still has to go up
    expect(away()).toBe(false);
    vi.runAllTimers();
    expect(away()).toBe(true);
    vi.useRealTimers();
  });

  it('checks the scene while it is out of sight and then lets it wait', async () => {
    allow3D(true);
    const scene = fakeScene();
    create.mockReturnValue(scene);
    const { container, rerender } = render(<Badge down={false} />);
    await waitFor(() => expect(create).toHaveBeenCalled(), { timeout: 3000 });
    const hanging = create.mock.calls[0][4]!;
    // It draws all of itself during the check
    expect(hanging()).toBe(AT_REST);
    await check(true);
    expect(container.querySelector('[data-ready][data-away]')).toBeInTheDocument();
    expect(scene.setRunning).toHaveBeenLastCalledWith(false);
    expect(hanging()).toBe(AWAY);
    rerender(<Badge down />);
    expect(scene.setRunning).toHaveBeenLastCalledWith(true);
    expect(hanging()).toMatchObject({ down: true, from: AWAY.from });
  });

  it('stops drawing the scene once it has gone up', async () => {
    allow3D(true);
    const scene = fakeScene();
    create.mockReturnValue(scene);
    const { rerender } = render(<Badge down />);
    await check(true);
    expect(scene.setRunning).toHaveBeenLastCalledWith(true);
    vi.useFakeTimers();
    rerender(<Badge down={false} />);
    vi.runAllTimers();
    vi.useRealTimers();
    expect(scene.setRunning).toHaveBeenLastCalledWith(false);
  });

  it('just shows or hides it for reduced motion', () => {
    allow3D(false, true);
    const { container, rerender } = render(<Badge down={false} />);
    expect(container.querySelector('[data-away]')).toBeInTheDocument();
    rerender(<Badge down />);
    expect(container.querySelector('[data-away]')).toBeNull();
    rerender(<Badge down={false} />);
    expect(container.querySelector('[data-away]')).toBeInTheDocument();
  });
});
