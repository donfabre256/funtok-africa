import 'webrtc-adapter';
import 'intersection-observer';
import { ResizeObserver } from '@juggle/resize-observer';
import { polyfill as scrollPolyfill } from 'smoothscroll-polyfill';

// Imported only by the APK entry, before hydration, never into Worker code.
if (!window.ResizeObserver) window.ResizeObserver = ResizeObserver;
scrollPolyfill();
if (!window.crypto.randomUUID) {
  window.crypto.randomUUID = () => {
    const bytes = window.crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = ((bytes[6] ?? 0) & 15) | 64;
    bytes[8] = ((bytes[8] ?? 0) & 63) | 128;
    const hex = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  };
}
// Older engines lack grid, flex-gap, blur and individual transforms. These
// fallbacks are APK-only; modern phones keep their supported layout/effects.
if (!CSS.supports('display', 'grid')) document.documentElement.classList.add('android-old-layout');

const probe = document.createElement('div');
probe.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';
probe.appendChild(document.createElement('div'));
probe.appendChild(document.createElement('div'));
document.documentElement.appendChild(probe);
if (probe.scrollHeight !== 1) document.documentElement.classList.add('android-no-flex-gap');
probe.remove();

if (!CSS.supports('scroll-snap-type', 'y mandatory')) {
  const timers = new WeakMap<Element, ReturnType<typeof setTimeout>>();
  document.addEventListener('scroll', event => {
    const feed = event.target;
    if (!(feed instanceof HTMLElement) || !feed.classList.contains('snap-feed')) return;
    clearTimeout(timers.get(feed));
    timers.set(feed, setTimeout(() => {
      if (feed.clientHeight) feed.scrollTo({ top: Math.round(feed.scrollTop / feed.clientHeight) * feed.clientHeight, behavior: 'smooth' });
    }, 180));
  }, true);
}
