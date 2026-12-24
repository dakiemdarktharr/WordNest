export function subscribeResize(
  el: HTMLElement,
  fn: (width: number, height: number) => void,
) {
  const run = () => {
    if (el.clientWidth && el.clientHeight) fn(el.clientWidth, el.clientHeight);
  };
  const observer = new ResizeObserver(run);
  observer.observe(el);
  return () => observer.disconnect();
}
