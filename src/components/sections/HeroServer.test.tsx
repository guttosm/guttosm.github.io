import { act, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HeroServer } from './HeroServer';
import { createServerScene } from './serverScene';

vi.mock('./serverScene', () => ({ createServerScene: vi.fn() }));

const create = vi.mocked(createServerScene);
const picture = (container: HTMLElement) => container.querySelector('img[src$="hero-server.webp"]');

function allow3D(matches: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (media) => ({ matches, media, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList,
  );
}

describe('HeroServer', () => {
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
    const { container } = render(<HeroServer />);
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(picture(container)).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it('keeps the picture when the browser cannot draw the scene', async () => {
    allow3D(true);
    create.mockImplementation(() => {
      throw new Error('No WebGL');
    });
    const { container } = render(<HeroServer />);
    await waitFor(() => expect(create).toHaveBeenCalled(), { timeout: 3000 });
    expect(container.querySelector('canvas')).toBeNull();
    expect(container.querySelector('[data-ready]')).toBeNull();
    expect(picture(container)).toBeInTheDocument();
  });

  it('shows the 3D scene when it is ready and frees it on leaving', async () => {
    allow3D(true);
    const scene = { point: vi.fn(), resize: vi.fn(), setRunning: vi.fn(), dispose: vi.fn() };
    create.mockReturnValue(scene);
    const { container, unmount } = render(<HeroServer />);
    await waitFor(() => expect(container.querySelector('[data-ready] canvas')).toBeInTheDocument(), { timeout: 3000 });
    unmount();
    expect(scene.dispose).toHaveBeenCalledOnce();
  });

  it('goes back to the picture when the scene runs slowly', async () => {
    allow3D(true);
    const scene = { point: vi.fn(), resize: vi.fn(), setRunning: vi.fn(), dispose: vi.fn() };
    create.mockReturnValue(scene);
    const { container } = render(<HeroServer />);
    await waitFor(() => expect(container.querySelector('[data-ready]')).toBeInTheDocument(), { timeout: 3000 });
    act(() => create.mock.calls[0][3]());
    expect(container.querySelector('canvas')).toBeNull();
    expect(container.querySelector('[data-ready]')).toBeNull();
    expect(scene.dispose).toHaveBeenCalledOnce();
  });
});
