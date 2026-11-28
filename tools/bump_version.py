#!/usr/bin/env python3
"""배포 전에 실행: VERSION 파일의 번호를 올리고, 모든 JS 모듈 주소에 ?v=번호 를 붙인
import map을 index.html에 써 넣는다. (GitHub Pages는 파일을 10분쯤 브라우저에 저장해 두기
때문에, 이렇게 하지 않으면 새 파일과 옛 파일이 섞여 실행될 수 있다.)

사용법:
  python3 tools/bump_version.py          # 1.3 → 1.4 (마지막 숫자 +1)
  python3 tools/bump_version.py --major  # 1.4 → 2.0
  python3 tools/bump_version.py --keep   # 번호는 그대로, index.html 만 다시 씀
"""
import json, pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
vfile = root / 'VERSION'
major, minor = (vfile.read_text().strip() if vfile.exists() else '1.0').split('.')[:2]
major, minor = int(major), int(minor)
if '--major' in sys.argv:
    major, minor = major + 1, 0
elif '--keep' not in sys.argv:
    minor += 1
ver = f'{major}.{minor}'
vfile.write_text(ver + '\n')

imports = {'pixi.js': f'./lib/pixi.min.mjs?v={ver}'}
for f in sorted((root / 'js').rglob('*.js')):
    rel = './' + f.relative_to(root).as_posix()
    imports[rel] = f'{rel}?v={ver}'
block = '<script type="importmap">\n' + json.dumps({'imports': imports}, ensure_ascii=False, indent=1) + '\n</script>'

def rewrite(name, entry):
    path = root / name
    html = path.read_text(encoding='utf-8')
    html = re.sub(r'<script type="importmap">.*?</script>', block, html, flags=re.S)
    if entry:
        html = re.sub(r'<script type="module" src="[^"]*"></script>', f'<script type="module" src="{entry}?v={ver}"></script>', html)
    html = re.sub(r'<meta name="app-version" content="[^"]*">', f'<meta name="app-version" content="{ver}">', html)
    if 'name="app-version"' not in html:
        html = html.replace('<meta charset="UTF-8">', f'<meta charset="UTF-8">\n<meta name="app-version" content="{ver}">')
    path.write_text(html, encoding='utf-8')

rewrite('index.html', 'js/main.js')
rewrite('garage.html', None)
print('version', ver, '-', len(imports), 'modules')
