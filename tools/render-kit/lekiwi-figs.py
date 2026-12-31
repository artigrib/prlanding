#!/usr/bin/env python3
"""Step pictures for the LeKiwi guide (navody/lekiwi-sestaveni, en/guides/lekiwi-assembly).

Cut from the authors' own assembly photos (SIGRobotics-UIUC/LeKiwi, Apache-2.0, see img/assembly/lekiwi/NOTICE.txt):
trimmed or centred on 1200 x 900, scaled, metadata removed. Nothing in the photos is retouched. The SVGs are drawn by hand.

Usage: git clone https://github.com/SIGRobotics-UIUC/LeKiwi <dir> && git -C <dir> checkout efa608d7
       python3 tools/render-kit/lekiwi-figs.py <dir>        (needs Pillow)
Writes img/assembly/lekiwi/<id>-{1200,600}.{webp,jpg}, each under 120 KB.
"""
import io
import pathlib
import sys

from PIL import Image, ImageOps

SRC = pathlib.Path(sys.argv[1]) / 'media/assembly_imgs'
OUT = pathlib.Path(__file__).resolve().parents[2] / 'img/assembly/lekiwi'
LIMIT, BG = 120 * 1024, '#EEEEEB'
# id: (photo, crop left, top, right, bottom as fractions; None = whole photo centred on the background)
FIGS = {
    '01-robot': ('IMG_1940.jpg', (0, 0, 1, 1)),
    '04-print-base': ('DSC00007.jpg', (0, 0, 1, 1)),
    '05-print-mounts': ('IMG_1922.jpg', (0, 0, 1, 1)),
    '08-motor': ('DSC00001.jpg', (0, 0, 1, 1)),
    '09-mount': ('DSC00002.jpg', (0, 0.14, 1, 0.97)),
    '10-hub': ('DSC00004.jpg', None),
    '11-horn': ('DSC00005.jpg', None),
    '12-wheel': ('DSC00003.jpg', None),
    '13-holders': ('IMG_1926.jpg', (0, 0, 1, 1)),
    '14-board': ('IMG_1927.jpg', (0, 0, 1, 1)),
    '15-layout': ('IMG_1928.jpg', (0, 0, 1, 1)),
    '16-arm': ('IMG_1933.jpg', (0.1, 0, 0.78, 0.68)),
    '17-top': ('IMG_1929.jpg', (0, 0, 1, 1)),
    '18-cables': ('IMG_1930.jpg', (0, 0.12, 1, 0.92)),
    '19-join': ('IMG_1933.jpg', (0, 0, 1, 1)),
    '20-camera-base': ('IMG_1935.jpg', (0, 0.18, 1, 0.75)),
    '21-camera-wrist': ('IMG_1934.jpg', (0, 0.03, 1, 0.88)),
    '22-plug': ('IMG_1938.jpg', (0, 0, 1, 1)),
    '24-calibrate': ('IMG_1939.jpg', (0, 0, 1, 1)),
}


def save(im, path, fmt):
    for q in range(82, 30, -4):
        b = io.BytesIO()
        im.save(b, fmt, quality=q, **({'method': 6} if fmt == 'WEBP' else {'optimize': True, 'progressive': True}))
        if len(b.getvalue()) < LIMIT:
            path.write_bytes(b.getvalue())
            return
    raise SystemExit(f'{path.name}: too big')


OUT.mkdir(parents=True, exist_ok=True)
for name, (photo, crop) in FIGS.items():
    im = ImageOps.exif_transpose(Image.open(SRC / photo)).convert('RGB')
    if crop:
        w, h = im.size
        im = im.crop((int(crop[0] * w), int(crop[1] * h), int(crop[2] * w), int(crop[3] * h)))
        im = ImageOps.pad(im, (1200, 900), Image.LANCZOS, BG) if im.width < im.height else ImageOps.fit(im, (1200, 900), Image.LANCZOS)
    else:
        im = ImageOps.pad(im, (1200, 900), Image.LANCZOS, BG)
    for size in (1200, 600):
        out = im.resize((size, size * 3 // 4), Image.LANCZOS) if size != 1200 else im
        save(out, OUT / f'{name}-{size}.webp', 'WEBP')
        save(out, OUT / f'{name}-{size}.jpg', 'JPEG')
