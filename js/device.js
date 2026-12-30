// What are we running on, and keeping the browser out of the way: no text selection, copy menus, zooming, swiping back or scrolling while you play.
const mq = q => { try { return matchMedia(q).matches; } catch { return false; } }, ua = navigator.userAgent || '';
// iPads say they are Macs, but no Mac has a touch screen
export const ios = /iP(hone|ad|od)/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
export const mobile = /[?&]touch\b/.test(location.search) || ios || android || (navigator.maxTouchPoints > 0 && mq('(pointer:coarse)') && !mq('(any-pointer:fine)'));
export const tablet = () => Math.min(innerWidth, innerHeight) >= 560;
export const phoneName = () => ios ? (tablet() ? 'iPad' : 'iPhone') : tablet() ? 'tablet' : 'phone';
const typing = e => !!e.target?.closest?.('input:not([type=range]):not([type=checkbox]),textarea,select');
export function guard(playing, leaving) { // playing(): a match has the screen. leaving(): closing now would lose a match
  const stop = e => { if (e.cancelable) e.preventDefault(); }, hard = { passive: false };
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, stop, hard); // pinch zoom on iPhone and iPad
  for (const t of ['selectstart', 'dragstart', 'contextmenu', 'copy', 'cut']) document.addEventListener(t, e => { if (!typing(e)) stop(e); });
  document.addEventListener('dblclick', e => { if (!typing(e)) stop(e); }, hard);
  // two fingers never zoom, and nothing scrolls or refreshes during a match
  document.addEventListener('touchmove', e => { if (e.touches.length > 1 || playing()) stop(e); }, hard);
  // a second quick tap is how iPhones start a zoom
  let up = 0; document.addEventListener('touchend', e => { const n = performance.now(); if (n - up < 320 && !e.target.closest?.('button,input,select,a,label,summary')) stop(e); up = n; }, hard);
  addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey || playing()) stop(e); }, hard);
  addEventListener('keydown', e => {
    const mod = e.ctrlKey || e.metaKey; if (mod && ['Equal', 'Minus', 'Digit0', 'NumpadAdd', 'NumpadSubtract', 'Numpad0'].includes(e.code)) return stop(e);
    if (!playing()) return; if (mod && 'SDFGPOUHJERTNBLA'.includes(e.code.replace('Key', '')) && e.code !== 'KeyR') return stop(e);
    if (['Slash', 'Quote', 'Backspace', 'AltLeft', 'AltRight', 'F1', 'F3', 'F6', 'F7', 'F10', 'Space', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.code)) stop(e);
  }, true);
  // middle click scrolling, and the back and forward buttons on a mouse
  for (const t of ['mousedown', 'mouseup', 'auxclick']) addEventListener(t, e => { if (e.button === 1 || e.button > 2) stop(e); }, hard);
  addEventListener('beforeunload', e => { if (leaving()) { e.preventDefault(); e.returnValue = ''; } });
  addEventListener('scroll', () => { if (scrollX || scrollY) scrollTo(0, 0); }); addEventListener('focusout', () => setTimeout(() => scrollTo(0, 0), 60));
}
let wl = null; export async function awake(on) { try { if (on) wl ||= await navigator.wakeLock?.request('screen'); else { await wl?.release(); wl = null; } } catch { wl = null; } }
document.addEventListener('visibilitychange', () => { if (document.hidden) wl = null; });
// Android can hide its bars and hold the screen sideways. iPads turn a swipe down into "leave full screen", so they are left alone.
export async function bigScreen() { if (!android) return; try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch { } }
export const buzz = ms => { try { navigator.vibrate?.(ms); } catch { } };
