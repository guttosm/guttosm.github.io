/**
 * Runs `start` when the boot intro starts to fade from the page, like the page's own entrances: at once where it does
 * not play.
 * Returns what cancels it. BootIntro.tsx marks the root element for as long as it plays.
 */
export function afterIntro(start: () => void): () => void {
  const root = document.documentElement;
  if (!('booting' in root.dataset)) {
    start();
    return () => {};
  }
  const observer = new MutationObserver(() => {
    if ('booting' in root.dataset) return;
    observer.disconnect();
    start();
  });
  observer.observe(root, { attributes: true, attributeFilter: ['data-booting'] });
  return () => observer.disconnect();
}
