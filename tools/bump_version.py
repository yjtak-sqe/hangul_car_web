#!/usr/bin/env python3
"""배포 전에 실행: 모든 JS 모듈 주소에 ?v=버전 을 붙인 import map을 index.html에 써 넣는다.
GitHub Pages는 파일을 10분쯤 브라우저에 저장해 두기 때문에, 이렇게 하지 않으면
새 파일과 옛 파일이 섞여 실행될 수 있다."""
import json, pathlib, re, subprocess, datetime

root = pathlib.Path(__file__).resolve().parent.parent
try:
    ver = subprocess.check_output(['git', 'rev-parse', '--short', 'HEAD'], cwd=root, text=True).strip()
except Exception:
    ver = 'dev'
ver = datetime.datetime.now().strftime('%m%d%H%M') + '-' + ver

imports = {'pixi.js': f'./lib/pixi.min.mjs?v={ver}'}
for f in sorted((root / 'js').rglob('*.js')):
    rel = './' + f.relative_to(root).as_posix()
    imports[rel] = f'{rel}?v={ver}'
block = '<script type="importmap">\n' + json.dumps({'imports': imports}, ensure_ascii=False, indent=1) + '\n</script>'

html = (root / 'index.html').read_text(encoding='utf-8')
html = re.sub(r'<script type="importmap">.*?</script>', block, html, flags=re.S)
html = re.sub(r'<script type="module" src="[^"]*"></script>', f'<script type="module" src="js/main.js?v={ver}"></script>', html)
html = re.sub(r'<meta name="app-version" content="[^"]*">', f'<meta name="app-version" content="{ver}">', html)
if 'name="app-version"' not in html:
    html = html.replace('<meta charset="UTF-8">', f'<meta charset="UTF-8">\n<meta name="app-version" content="{ver}">')
(root / 'index.html').write_text(html, encoding='utf-8')
print('version', ver, '-', len(imports), 'modules')
