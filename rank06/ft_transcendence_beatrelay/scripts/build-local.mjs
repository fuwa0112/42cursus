import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';

const source = path => readFileSync(path, 'utf8');
const encoded = path => readFileSync(path).toString('base64');
const font = 'node_modules/@fontsource/barlow-condensed';
const css = source('local/style.css').replace('__FONT__', () => encoded(font+'/files/barlow-condensed-latin-800-normal.woff2'));
const audio = source('local/audio.js')
  .replace('__INDEX__', () => source('local/voice/atlas.json'))
  .replace('__MP3__', () => encoded('local/voice/atlas.mp3'));
const palette = {'#171932':'#191b3b','#39365b':'#6b4663','#ae7e91':'#ffd394','#a17493':'#ffab82','#805e88':'#e87c84','#74637f':'#c79291','#615575':'#988695','#474264':'#4c4768','#77708a':'#bd87ac'};
const art = source('web/art.js').replaceAll('export ', '').replace(/#[0-9a-f]{6}/g, c => palette[c] || c);
const js = [art,source('local/avatars.js'),source('local/floor.js'),audio,source('local/rules.mjs').replaceAll('export ',''),source('local/game.js')].join('\n');
const template = source('local/page.html')
  .replace('__CSS__', () => css)
  .replace(/<script>__ART__[\s\S]*?<\/script>/, '__SCRIPT__')
  .replace('</html>', () => '<!--\n'+source(font+'/LICENSE').replaceAll('-->', '—>')+'\n--></html>');
mkdirSync('dist/assets',{recursive:true});
writeFileSync('dist/assets/local-session.js', js);
writeFileSync('dist/local.html', template.replace('__ONLINE__','<a href="/online">オンラインロビー</a>').replace('__SCRIPT__','<script src="/assets/local-session.js"></script>'));
writeFileSync('dist/beat-relay-v12.html', template.replace('__ONLINE__','').replace('__SCRIPT__', () => '<script>'+js+'</script>'));

const online = template.replace('<aside>', () => '<aside>'+source('local/online-panel.html'))
  .replace('<body>', '<body class="online">')
  .replace('名前を呼んで、最後の拍で返そう。','オンライン対戦　・　同じルームで名前を呼んで、拍を返そう。')
  .replace('__ONLINE__','<a href="/">ローカル対戦</a><a href="/account#stats">戦績</a>')
  .replace('__SCRIPT__','<script src="/assets/local-session.js"></script><script src="/assets/online.js"></script>');
writeFileSync('dist/online.html',online);
writeFileSync('dist/assets/online.js',source('local/online.js'));
