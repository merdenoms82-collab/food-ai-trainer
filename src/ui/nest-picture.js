import { store } from '../state/store.js';
import { html } from '../lib/html.js';
import { countOf } from '../lib/text.js';

/** Where eggs lie, in the order they are laid. */
const EGG_POSITIONS = [
  [150, 118],
  [205, 112],
  [258, 118],
  [120, 100],
  [178, 92],
  [232, 92],
  [288, 102],
  [152, 72],
  [208, 68],
];
const EGG_COLORS = ['#b9d3e4', '#d5dfe5', '#e2dccd'];
const EGG_ANGLES = [-9, 5, 12];
const TWIG_COLORS = ['#8a5a35', '#a87545', '#6b4227', '#c4935c', '#52321f'];
const TWIG_COUNT = 46;

/** Repeatable random numbers, so the nest looks the same every time. */
function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

const twigs = (() => {
  const random = createRandom(20261);
  return Array.from({ length: TWIG_COUNT }, (_, i) => {
    const x = Math.round(40 + random() * 110);
    const y = Math.round(122 + random() * 78);
    const width = Math.round(150 + random() * 130);
    const sag = Math.round(30 + random() * 30);
    const tilt = Math.round((random() - 0.5) * 26);
    return html`<path d="M${x} ${y}q${Math.round(width / 2)} ${sag} ${width} ${tilt}"
      stroke="${TWIG_COLORS[i % TWIG_COLORS.length]}" stroke-width="${(3 + random() * 3).toFixed(1)}"/>`;
  });
})();

const egg = ([x, y], i, isNew) => html`
  <g transform="translate(${x} ${y}) rotate(${EGG_ANGLES[i % 3]})">
    <g class="${isNew ? 'egg-drop' : ''}">
      <path d="M0-34C17-34 27-8 27 8 27 26 15 36 0 36S-27 26-27 8C-27-8-17-34 0-34" fill="${EGG_COLORS[i % 3]}"/>
      <path d="M12-26C27-6 28 28 2 36 34 34 32-6 12-26" fill="#1c1236" opacity=".2"/>
      <ellipse cx="-9" cy="-10" rx="5" ry="10" transform="rotate(20 -9 -10)" fill="#fff" opacity=".28"/>
    </g>
  </g>
`;

/** @param {{ isDropping?: boolean }} [options] Whether the last egg falls in */
export function nestPicture({ isDropping = false } = {}) {
  const total = store.kitchen.cooked.length;
  const shown = Math.min(total, EGG_POSITIONS.length);
  const eggs = EGG_POSITIONS.slice(0, shown)
    .map((position, i) => ({
      y: position[1],
      picture: egg(position, i, isDropping && i === shown - 1),
    }))
    // Eggs further back are drawn first.
    .sort((a, b) => a.y - b.y)
    .map(({ picture }) => picture);

  return html`
    <svg class="nest" viewBox="0 0 400 260" role="img"
      aria-label="A nest holding ${countOf(total, 'egg')}, one for each meal cooked at home">
      <ellipse cx="204" cy="232" rx="150" ry="18" fill="#000" opacity=".35"/>
      <path d="M42 124Q200 60 362 124 340 236 204 236 66 236 42 124" fill="#3c2416"/>
      ${eggs}
      <g fill="none" stroke-linecap="round">
        ${twigs}
        <path d="M46 126Q14 104 22 84M352 128Q384 110 380 88" stroke="#a87545" stroke-width="5"/>
      </g>
    </svg>
  `;
}
