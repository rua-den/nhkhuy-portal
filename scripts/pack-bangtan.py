#!/usr/bin/env python3
"""Pack a staged, verified private Bangtan preview for the portal owner."""
import argparse, base64, gzip, json
from pathlib import Path

p=argparse.ArgumentParser()
p.add_argument('snapshot',type=Path)
p.add_argument('destination',type=Path)
a=p.parse_args()
root=a.snapshot.resolve(strict=True)
chapters=sorted((root/'chapters').glob('CH*.html'))
n=len(chapters)
if not 1<=n<=212 or [f.stem for f in chapters]!=[f'CH{i:03}' for i in range(1,n+1)]:
    p.error('expected a contiguous staged snapshot')
paths=['index.html','assets/style.css','assets/reader.js']
if (root/'assets/cover.png').is_file(): paths.append('assets/cover.png')
for page in chapters:
    ch=page.stem
    paths.extend([f'chapters/{ch}.html',f'source/{ch}.md',f'art/{ch}.svg'])
    paths.extend(f'art/{ch}/{ch}-{j:02}.webp' for j in range(1,11))
with a.destination.open('xb') as output:
    with gzip.GzipFile(filename='',mode='wb',fileobj=output,mtime=0) as archive:
        archive.write(f'{{"kind":"bangtan-preview-v1","through":{n},"files":{{'.encode())
        for i,name in enumerate(paths):
            if i: archive.write(b',')
            archive.write(json.dumps(name).encode()+b':"'+base64.b64encode((root/name).read_bytes())+b'"')
        archive.write(b'}}')
