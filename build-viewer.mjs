import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export async function buildViewer() {
  const [html, script, config] = await Promise.all(
    ['dist/index.html','dist/room.js','dist/layout.json'].map(path => readFile(new URL(path,import.meta.url),'utf8'))
  );
  const layout = JSON.stringify(JSON.parse(config)).replaceAll('<','\\u003c');
  const entry = '<script src="room.js"></script>';
  if (!html.includes(entry)) throw Error('Missing planner script tag');
  await writeFile(new URL('Workshop.html',import.meta.url), html.replace(entry, () =>
    '<script type="application/json" id="bundledLayout">'+layout+'</script>\n<script>'+script+'</script>'));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await buildViewer();
