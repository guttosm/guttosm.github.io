import { act, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CreateScene } from '../../scenes/stage';
import { Picture3D } from './Picture3D';

const create = vi.fn<CreateScene>();
const load = () => Promise.resolve<CreateScene>(create);
const Picture = () => <Picture3D image="/server.webp" load={load} minWidth={701} />;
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

function allow3D(matches: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (media) => ({ matches, media, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList,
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
});
