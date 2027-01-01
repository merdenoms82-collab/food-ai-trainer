/** Keeps the screen on while cooking or while a timer runs, where the phone allows it. */

/** @type {WakeLockSentinel | null} */
let lock = null;
let isRequesting = false;
let isRefused = false;
let isWanted = false;
let onRefusal = () => {};

const shouldHold = () => isWanted && document.visibilityState === 'visible';

function release() {
  lock?.release().catch(() => {});
  lock = null;
}

async function update() {
  if (!shouldHold()) {
    release();
    return;
  }
  if (lock || isRequesting) return;
  isRequesting = true;
  try {
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => {
      lock = null;
    });
    isRefused = false;
  } catch {
    isRefused = true;
  }
  isRequesting = false;
  onRefusal(isRefused);
  // The reason to stay on may have gone while the request was pending.
  if (!shouldHold()) release();
}

export function keepAwake(wanted) {
  isWanted = wanted;
  update();
}

export const mayDim = () => isRefused;
/** @param {(isRefused: boolean) => void} listener */
export const watchRefusal = (listener) => {
  onRefusal = listener;
};

// Phones drop the lock whenever the page is hidden.
document.addEventListener('visibilitychange', update);
