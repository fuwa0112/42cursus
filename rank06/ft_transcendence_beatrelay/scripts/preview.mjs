// Make a portable practice edition from the same compiled game as the server.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
let html = readFileSync('dist/index.html', 'utf8').replace(
  '<html lang="ja">',
  '<html lang="ja" data-practice>'
);
html = html.replace(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g, (_, path) => {
  const js = readFileSync(join('dist', path), 'utf8').replace(/<\/script/gi, '<\\/script');
  return '<script type="module">' + js + '</script>';
});
html = html.replace(
  /<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,
  (_, path) => '<style>' + readFileSync(join('dist', path), 'utf8') + '</style>'
);
const notices = readFileSync('dist/third-party.txt', 'utf8').replaceAll('-->', '—>');
html = html.replace('</html>', () => '<!--\n' + notices + '\n-->\n</html>');
writeFileSync(process.argv[2] || 'dist/beat-relay.html', html);
