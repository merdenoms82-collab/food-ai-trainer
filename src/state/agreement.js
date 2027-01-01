/**
 * Agreeing to the terms. Kept apart from the kitchen, so that a restored backup or a fresh
 * start does not change it.
 */
import { STORAGE_KEY, TERMS_VERSION } from '../config.js';

const AGREEMENT_KEY = `${STORAGE_KEY}-ok`;
let agreedThisVisit = false;

export function hasAgreed() {
  try {
    return agreedThisVisit || localStorage.getItem(AGREEMENT_KEY) === TERMS_VERSION;
  } catch {
    return agreedThisVisit;
  }
}

export function agree() {
  agreedThisVisit = true;
  try {
    localStorage.setItem(AGREEMENT_KEY, TERMS_VERSION);
  } catch {
    // Without storage, the question comes back on the next visit.
  }
  navigator.storage?.persist?.().catch(() => {});
}
