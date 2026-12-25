# Makes made-up projects: a small folder with awkward names, and a big one.
import os, struct, zipfile, zlib
from urllib.parse import quote
os.makedirs('work', exist_ok=True)
def control(i, kind, x, y, w, h, **p):
    props = ''.join(f'<{k}>{v if k in ("src", "href") else quote(v)}</{k}>' for k, v in p.items())
    return f'<control controlID="{i}" controlTypeID="com.balsamiq.mockups::{kind}" x="{x}" y="{y}" w="{w}" h="{h}" measuredW="{w}" measuredH="{h}" zOrder="{i}" locked="false" isInGroup="-1"><controlProperties>{props}</controlProperties></control>'
def board(*c):
    return ('<mockup version="1.0" skin="sketch" measuredW="600" measuredH="400" mockupW="600" mockupH="400"><controls>' + ''.join(c) + '</controls></mockup>').encode()
def png(w, h):
    rows = b''.join(b'\0' + bytes(v for x in range(w) for v in ((200, 30, 30) if x < w // 2 else (30, 60, 200))) for y in range(h))
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(rows)) + chunk(b'IEND', b'')
link = lambda f: quote(f) + '&amp;bm;' + quote(f)
with zipfile.ZipFile('work/folder.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('Boat hire/Start.bmml', board(control(0, 'Title', 30, 20, 300, 45, text='Harbour boats'), control(1, 'Image', 30, 90, 200, 100, src='./assets/flag.png'), control(2, 'Button', 30, 220, 220, 30, text='See prices', href=link('Caf\u00e9 & prices #1 50%.bmml'))))
    z.writestr('Boat hire/Caf\u00e9 & prices #1 50%.bmml', board(control(0, 'Title', 30, 20, 400, 45, text='Cr\u00e8me br\u00fbl\u00e9e \u00a35'), control(1, 'Button', 30, 90, 160, 30, text='Back', href=link('Start.bmml')), control(2, 'Paragraph', 30, 150, 300, 60, text='Zanzibar kayak <b>not bold</b>')))
    z.writestr('Boat hire/assets/flag.png', png(200, 100))
with zipfile.ZipFile('work/big.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for n in range(1, 151):
        z.writestr(f'Big project/Board {n:03}.bmml', board(control(0, 'TitleWindow', 0, 0, 600, 400, text=f'Screen {n}'), *[control(i, 'Button', 20 + 140 * (i % 4), 50 + 40 * (i // 4), 120, 30, text=f'Button {n}-{i}') for i in range(1, 25)]))
