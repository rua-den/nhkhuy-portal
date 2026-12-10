#!/usr/bin/env python3
"""Stage a new private preview snapshot from an already verified offline novel."""
import argparse, html, os, re, shutil, tempfile
from pathlib import Path

p=argparse.ArgumentParser()
p.add_argument('source',type=Path)
p.add_argument('destination',type=Path,help='Non-public staging directory; must not exist')
p.add_argument('last_chapter',type=int)
a=p.parse_args()
if not 1 <= a.last_chapter <= 212:
    p.error('last_chapter must be 1–212')
src=a.source.resolve(strict=True)
dst=a.destination.absolute()
if dst.exists() or dst.is_symlink():
    p.error('destination must not exist')
dst.parent.mkdir(parents=True,exist_ok=True)
stage=Path(tempfile.mkdtemp(prefix='.bangtan-',dir=dst.parent))
try:
    def copy(name):
        target=stage/name
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(src/name,target)
    for name in ('assets/style.css','assets/reader.js','assets/cover.png'):
        if name!='assets/cover.png' or (src/name).is_file(): copy(name)
    rows=[]
    for i in range(1,a.last_chapter+1):
        ch=f'CH{i:03}'
        page=f'chapters/{ch}.html'
        text=(src/page).read_text(encoding='utf-8')
        if re.findall(r'data-keyframe="(\d+)"',text)!=list(map(str,range(1,11))):
            raise ValueError(f'{ch}: expected ten frames in order')
        copy(page)
        copy(f'source/{ch}.md')
        copy(f'art/{ch}.svg')
        for j in range(1,11): copy(f'art/{ch}/{ch}-{j:02}.webp')
        title=re.search(r'<title>(.*?)</title>',text)
        label=html.escape(html.unescape(title.group(1))) if title else ch
        rows.append(f'<li><a href="{page}">{label}</a> · 10 tranh</li>')
    (stage/'index.html').write_text(
      '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
      '<title>Tiểu thuyết Bangtan</title><link rel="stylesheet" href="assets/style.css">'
      '<main style="max-width:58rem;margin:2rem auto;padding:1rem"><a href="/">Về Portal</a><h1>Tiểu thuyết Bangtan</h1>'
      f'<p id="huong-dan">Bản đọc riêng. Đã kiểm {a.last_chapter}/212 chương; mỗi chương có 10 tranh.</p>'
      f'<h2 id="muc-luc">Mục lục</h2><ol>{"".join(rows)}</ol></main></html>',encoding='utf-8')
    stage.rename(dst)
except BaseException:
    shutil.rmtree(stage,ignore_errors=True)
    raise
