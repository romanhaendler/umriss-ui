/* A page's scroll is locked while any dialog stands in it: a count per
   document (an iframe has its own), so a nested dialog's closing does not free
   the page under the outer one. The browser locks nothing itself; the
   scrollbar's width is made up in padding so the page does not jump - unless
   the root holds a stable scrollbar gutter, which already keeps that width. */
const locks = new WeakMap<Document, { count: number; restore: () => void }>();

export function lockScroll(doc: Document = document): void {
  const lock = locks.get(doc);
  if (lock) {
    lock.count++;
    return;
  }
  const root = doc.documentElement;
  const view = doc.defaultView ?? window;
  const { overflow, paddingRight } = root.style;
  const computed = view.getComputedStyle(root);
  const bar = view.innerWidth - root.clientWidth;
  const gutter = computed.getPropertyValue("scrollbar-gutter").includes("stable");
  root.style.overflow = "hidden";
  if (bar > 0 && !gutter) root.style.paddingRight = `calc(${computed.paddingRight} + ${bar}px)`;
  locks.set(doc, {
    count: 1,
    restore: () => {
      root.style.overflow = overflow;
      root.style.paddingRight = paddingRight;
    },
  });
}

export function unlockScroll(doc: Document = document): void {
  const lock = locks.get(doc);
  if (!lock || --lock.count > 0) return;
  locks.delete(doc);
  lock.restore();
}
