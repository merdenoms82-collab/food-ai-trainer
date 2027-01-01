import { fillDinners } from '../../domain/planner.js';
import { DEFAULT_HOUSEHOLD } from '../../config.js';
import { $ } from '../../lib/dom.js';
import { isApplePhone, isFramed, isInstalled, isPhone } from '../../lib/device.js';
import { html } from '../../lib/html.js';
import { createBackup, createBackupFile, parseBackup } from '../../state/backup.js';
import {
  deleteEverything,
  emptyKitchen,
  markUndo,
  snapshot,
  store,
  undo,
  useKitchen,
} from '../../state/store.js';
import { on } from '../events.js';
import { refresh } from '../screen.js';
import { closeSheet, openSheet } from '../sheet.js';
import { toast } from '../toast.js';

const KEEP_URL_MS = 30_000;

const backupSheet = () => html`
  <h2>Backup and delete</h2>
  <p>
    Your kitchen is saved in this browser only. A backup gets it back if the browser is cleared, or
    moves it to another phone.
  </p>
  ${
    isApplePhone &&
    !isInstalled() &&
    html`<p class="muted small">
      On iPhone, Safari can clear a site you haven’t opened for a week. Adding DarsNest to your Home
      Screen prevents that. The Home Screen version starts empty, so make a backup here and bring it
      back there.
    </p>`
  }
  <div class="row row--wrap">
    ${!isFramed && html`<button class="button" data-click="save-backup-file">Save a backup file</button>`}
    <button class="button button--secondary" data-click="copy-backup">Copy backup as text</button>
  </div>
  <textarea class="field" id="backup-copy" rows="4" readonly hidden aria-label="Your backup"></textarea>

  <section class="stack">
    <div>
      <h3>Bring a backup back</h3>
      <p class="muted small">This replaces the kitchen that is here now.</p>
    </div>
    <label for="backup-file">Choose the file
      <input class="field" type="file" id="backup-file" data-change="restore-file" accept=".json,application/json,text/plain">
    </label>
    <form class="stack" data-submit="restore-text">
      <label for="backup-text">Or paste the text
        <textarea class="field" id="backup-text" rows="3" autocomplete="off"></textarea>
      </label>
      <button class="button button--secondary">Bring it back</button>
    </form>
    <p class="warning" id="backup-error" role="alert" hidden></p>
  </section>

  <section>
    <h3>Delete everything</h3>
    <p class="muted small">
      Removes your kitchen, plans, notes and family recipes from this browser. It can’t be undone.
    </p>
    <button class="link link--danger" data-click="delete-everything">Delete everything</button>
  </section>
`;

function showError(message) {
  const error = $('#backup-error');
  error.textContent = message;
  error.hidden = false;
}

function restore(contents) {
  const backup = parseBackup(contents);
  if (!backup) {
    showError('That is not a DarsNest backup. Nothing was changed.');
    return;
  }
  markUndo(snapshot());
  try {
    useKitchen({ ...emptyKitchen(), household: { ...DEFAULT_HOUSEHOLD }, ...backup });
    store.kitchen.household ??= { ...DEFAULT_HOUSEHOLD };
    fillDinners();
    refresh({ toTop: true });
  } catch (error) {
    console.error(error);
    undo();
    refresh();
    showError('That backup could not be read. Nothing was changed.');
    return;
  }
  closeSheet();
  toast('Your kitchen is back', { canUndo: true });
}

function download(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), KEEP_URL_MS);
}

/** Phones hand the file to their share menu. Returns whether that took care of it. */
async function share(file) {
  if (!isPhone || !navigator.canShare?.({ files: [file] })) return false;
  try {
    await navigator.share({ files: [file] });
    return true;
  } catch (error) {
    return error?.name === 'AbortError';
  }
}

on('click', {
  'open-backup': () => openSheet(backupSheet()),
  async 'save-backup-file'() {
    const file = createBackupFile(store.kitchen);
    if (await share(file)) return;
    download(file);
    toast('Backup saved to your downloads');
  },
  async 'copy-backup'() {
    const contents = createBackup(store.kitchen);
    try {
      await navigator.clipboard.writeText(contents);
      toast('Backup copied. Paste it somewhere safe');
    } catch {
      const field = $('#backup-copy');
      field.hidden = false;
      field.value = contents;
      field.select();
    }
  },
  'delete-everything'(data, button) {
    if (!data.isConfirmed) {
      data.isConfirmed = 'true';
      button.textContent = 'Tap again to delete everything';
      return;
    }
    deleteEverything();
    window.location.hash = '';
    window.location.reload();
  },
});

on('change', {
  async 'restore-file'(_, input) {
    const [file] = input.files;
    if (!file) return;
    const contents = await file.text();
    input.value = '';
    restore(contents);
  },
});

on('submit', { 'restore-text': (_, form) => restore(form.elements[0].value) });
