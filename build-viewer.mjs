import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export async function buildViewer() {
  const [html, i18n, model, script, config] = await Promise.all(
    ['dist/index.html','dist/i18n.js','dist/model.js','dist/room.js','dist/layout.json'].map(path => readFile(new URL(path,import.meta.url),'utf8'))
  );
  const {normalizeLayout,valid} = (await import('./dist/model.js')).default;
  const normalized = normalizeLayout(JSON.parse(config));
  if (!valid(normalized)) throw Error('Invalid workshop layout');
  const layout = JSON.stringify(normalized).replaceAll('<','\\u003c');
  const entry = '<script src="i18n.js"></script><script src="model.js"></script><script src="room.js"></script>';
  if (!html.includes(entry)) throw Error('Missing planner script tag');
  await writeFile(new URL('Workshop.html',import.meta.url), html.replace(entry, () =>
    '<script type="application/json" id="bundledLayout">'+layout+'</script>\n<script>'+i18n+'</script>\n<script>'+model+'</script>\n<script>'+script+'</script>'));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await buildViewer();
