"""Build the downloadable game or the same-origin application entry from ACE."""
import argparse
from pathlib import Path

STATIC = Path(__file__).resolve().parents[1] / 'app/static'
ACE = STATIC / 'ace'
parser = argparse.ArgumentParser()
parser.add_argument('output',type=Path)
parser.add_argument('--server',action='store_true')
args=parser.parse_args()
html=(ACE/'index.html').read_text()
for name in ['style.css','encore.css','arcade.css','engine.js','encounters.js','flow.js','rankdata.js','reels.js','scenes.js','ui.js']:
    tag=f'<link rel="stylesheet" href="{name}">' if name.endswith('.css') else f'<script src="{name}"></script>'
    if args.server:
        replacement=tag.replace(name,'/ace/'+name)
    else:
        contents=(ACE/name).read_text()
        element='style' if name.endswith('.css') else 'script'
        replacement=f'<{element}>\n{contents}\n</{element}>'
    assert html.count(tag)==1,name
    html=html.replace(tag,replacement)
if args.server:
    html=html.replace('<script src="/ace/ui.js">','<script src="/ace-account.js"></script><script src="/ace/ui.js">')
    html=html.replace('<main id="app">','<nav class="campus-nav" aria-label="キャンパス"><a href="/campus.html#arena">週末Rush対戦</a><a href="/campus.html#stats">自分の戦績</a><a href="/campus.html#people">フレンド</a><a href="/campus.html#auth">アカウント</a></nav><main id="app">')
    html=html.replace('</footer>','<br><a href="/campus.html#privacy">プライバシー</a>　<a href="/campus.html#terms">利用規約</a></footer>')
args.output.write_text(html)
