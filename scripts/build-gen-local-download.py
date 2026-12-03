#!/usr/bin/env python3
"""Rebuild the owner-only Gen Local tools download from the repo source."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root=Path(__file__).resolve().parents[1]
source=root/"tools"/"xuong-clip-local"
output=root/"public"/"clip-studio"/"gen-local-windows.zip"
files=["BAT-DAU.md","xuong.py","tao-clip.cmd","test_xuong.py",
       "examples/200k.txt","examples/200k-storyboard.json"]
with ZipFile(output,"w",compression=ZIP_DEFLATED) as z:
    for file in files:
        data=(source/file).read_bytes()
        if file.endswith(".cmd"):
            data=data.replace(b"\r\n",b"\n").replace(b"\n",b"\r\n")
        info=ZipInfo("Xuong-Clip-Local/"+file,(2026,12,3,0,0,0))
        info.compress_type=ZIP_DEFLATED
        z.writestr(info,data)
print(output)
