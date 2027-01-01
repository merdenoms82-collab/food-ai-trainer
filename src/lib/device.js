const { userAgent, maxTouchPoints } = navigator;

/** An iPhone or iPad. Newer iPads say they are a Mac. */
export const isApplePhone =
  /iP(hone|ad|od)/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);

export const isPhone = /iP(hone|ad|od)|Android/.test(userAgent);

/** Opened inside another app, such as Facebook or Instagram. */
export const isInAppBrowser =
  /FBAN|FBAV|Instagram|musical_ly|TikTok|BytedanceWebview|Snapchat|Pinterest|; wv\)/i.test(
    userAgent,
  );

/** Opened from a Home Screen icon. */
export const isInstalled = () =>
  Boolean(navigator.standalone) || matchMedia('(display-mode: standalone)').matches;

export const isFramed = window.self !== window.top;
