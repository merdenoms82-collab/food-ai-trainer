import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

/** Files from `public/` that the app needs to open without a connection. */
const PUBLIC_FILES = ['manifest.webmanifest', 'icon.png', 'images/welcome.jpg'];

/**
 * Writes `sw.js` with the files of this build and a version made from their contents, so a
 * browser only installs it again when something changed.
 */
export function serviceWorker({ source }) {
  let config;
  return {
    name: 'darsnest-service-worker',
    apply: 'build',
    enforce: 'post',
    configResolved(resolved) {
      config = resolved;
    },
    async generateBundle(_, bundle) {
      const hash = createHash('sha256');
      const built = Object.values(bundle).filter(({ fileName }) =>
        /\.(js|css|html)$/.test(fileName),
      );
      for (const file of built) hash.update(file.code ?? file.source);

      const fonts = (await readdir(path.join(config.publicDir, 'fonts')))
        .filter((name) => name.endsWith('.woff2'))
        .map((name) => `fonts/${name}`);
      const publicFiles = [...PUBLIC_FILES, ...fonts];
      for (const name of publicFiles)
        hash.update(await readFile(path.join(config.publicDir, name)));

      const files = built
        .map(({ fileName }) => fileName)
        .filter((name) => !name.endsWith('.html'))
        .concat(publicFiles);
      const code = await readFile(path.join(config.root, source), 'utf8');
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: code
          .replace('__VERSION__', JSON.stringify(hash.digest('hex').slice(0, 10)))
          .replace('__FILES__', JSON.stringify(files)),
      });
    },
  };
}
