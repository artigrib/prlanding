#!/usr/bin/env python3
"""Step pictures for the AmazingHand guide (navody/amazinghand-sestaveni, en/guides/amazinghand-assembly).

Cut from the authors' assembly and printing PDFs and README pictures (pollen-robotics/AmazingHand, CC BY 4.0, see
img/assembly/hand/NOTICE.txt): cropped, put side by side on 1200 x 900, scaled, metadata removed. Nothing in the photos is
retouched; the red arrows are the authors'.

Usage: git clone https://github.com/pollen-robotics/AmazingHand <dir> && git -C <dir> checkout 3e824107
       python3 tools/render-kit/hand-figs.py <dir>        (needs Pillow and pdftoppm)
Writes img/assembly/hand/<id>-{1200,600}.{webp,jpg}, each under 120 KB.
"""
import functools
import io
import pathlib
import subprocess
import sys

from PIL import Image

SRC = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(__file__).resolve().parents[2] / 'img/assembly/hand'
LIMIT, BG, GAP = 120 * 1024, '#EEEEEB', 14
A, T = 'docs/AmazingHand_Assembly.pdf', 'docs/AmazingHand_3DprintingTips.pdf'
# id: rows of crops; a crop is (pdf, page, left, top, right, bottom) on a 636 x 358 page, or the name of a picture
FIGS = {
    '01-tools': [[(A, 4, 168, 135, 529, 347)]],
    '03-ids': [['assets/Both_Hands-IDs.jpg']],
    '04-print-fingers': [[(T, 1, 10, 12, 281, 342)]],
    '05-print-shells': [[(T, 2, 11, 17, 101, 245), (T, 2, 245, 17, 320, 243), (T, 4, 10, 12, 213, 345)]],
    '06-print-palm': [[(T, 3, 3, 19, 273, 305), (T, 5, 27, 20, 203, 330)]],
    '07-slide': [[(A, 7, 36, 143, 121, 224), (A, 7, 135, 143, 220, 224)], [(A, 7, 38, 233, 120, 341), (A, 7, 134, 233, 221, 345)]],
    '08-tight': [[(A, 7, 350, 133, 438, 213), (A, 7, 451, 133, 532, 213)], [(A, 7, 350, 220, 438, 350), (A, 7, 451, 220, 539, 350)]],
    '09-rod': [[(A, 6, 25, 112, 274, 145)], [(A, 6, 304, 106, 383, 156), (A, 6, 343, 173, 404, 221), (A, 6, 447, 173, 528, 221)]],
    '10-horn': [[(A, 6, 12, 266, 88, 344), (A, 6, 98, 266, 201, 344), (A, 6, 211, 266, 286, 344)], [(A, 6, 294, 266, 393, 344), (A, 6, 401, 266, 483, 342), (A, 6, 528, 266, 605, 344)]],
    '11-jig': [[(A, 10, 22, 166, 149, 251), (A, 10, 208, 132, 292, 234)], [(A, 10, 328, 146, 491, 234), (A, 10, 427, 266, 589, 348)]],
    '12-rod': [[(A, 11, 190, 151, 281, 197), (A, 11, 293, 151, 445, 190)], [(A, 11, 454, 151, 606, 190), (A, 11, 306, 199, 457, 249)], [(A, 11, 466, 206, 607, 242)]],
    '13-horn-rod': [[(A, 12, 31, 139, 172, 241), (A, 12, 211, 113, 318, 253)], [(A, 12, 333, 113, 421, 256), (A, 12, 456, 114, 598, 254)]],
    '14-distal': [[(A, 13, 137, 78, 257, 142), (A, 13, 298, 112, 439, 175)], [(A, 13, 468, 90, 624, 134)], [(A, 13, 468, 144, 627, 184)]],
    '15-gimbal': [[(A, 13, 14, 177, 160, 272), (A, 13, 197, 192, 279, 286)], [(A, 13, 298, 192, 389, 283), (A, 13, 415, 192, 627, 286)]],
    '16-proximal': [[(A, 14, 16, 83, 171, 196), (A, 14, 201, 95, 400, 193)], [(A, 14, 410, 114, 610, 191), (A, 14, 373, 219, 588, 324)]],
    '17-link-rod': [[(A, 15, 28, 77, 155, 243), (A, 15, 240, 83, 328, 269), (A, 15, 379, 83, 447, 269)]],
    '18-shells': [[(A, 16, 215, 70, 316, 269), (A, 16, 336, 70, 442, 269), (A, 16, 481, 70, 582, 269)]],
    '19-bushings': [[(A, 17, 28, 134, 156, 255), (A, 17, 240, 132, 347, 252), (A, 17, 418, 132, 515, 252)]],
    '20-servos': [[(A, 18, 25, 142, 157, 256), (A, 18, 219, 101, 300, 195)], [(A, 18, 355, 101, 436, 269), (A, 18, 491, 101, 597, 269)]],
    '21-join': [[(A, 19, 225, 108, 458, 261), (A, 19, 542, 108, 585, 318)]],
    '22-link': [[(A, 20, 46, 84, 131, 264), (A, 20, 186, 91, 311, 256)], [(A, 20, 328, 91, 461, 256), (A, 20, 501, 84, 590, 264)]],
    '23-middle': [[(A, 22, 393, 96, 594, 338)]],
    '24-tune': [[(A, 23, 38, 176, 151, 350), (A, 23, 415, 175, 529, 351)]],
    '25-four': [[(A, 24, 239, 103, 532, 350)]],
    '26-fingers': [[(A, 30, 18, 70, 144, 313), (A, 30, 159, 70, 288, 313), (A, 30, 303, 70, 436, 313), (A, 30, 463, 72, 610, 314)]],
    '27-thumb': [[(A, 31, 112, 83, 229, 325), (A, 31, 303, 57, 464, 325)]],
    '28-palm': [[(A, 32, 28, 101, 190, 298), (A, 32, 255, 112, 623, 278)]],
    '29-bus': [[(A, 33, 90, 101, 525, 346)]],
    '30-demo': [['assets/Patterns_Overview.jpg']],
    '31-palm-shell': [[(A, 35, 30, 66, 239, 286), (A, 35, 251, 66, 405, 286), (A, 35, 419, 66, 583, 286)]],
    '32-top-shell': [[(A, 36, 97, 59, 260, 305), (A, 36, 298, 59, 438, 305)]],
    '33-done': [[(A, 37, 87, 50, 545, 308)]],
}


@functools.lru_cache(8)
def page(pdf, n):
    png = subprocess.run(['pdftoppm', '-r', '300', '-png', '-f', str(n), '-l', str(n), str(SRC / pdf)], capture_output=True, check=True).stdout
    return Image.open(io.BytesIO(png)).convert('RGB')


def crop(c):
    if isinstance(c, str):
        return Image.open(SRC / c).convert('RGB')
    im = page(c[0], c[1])
    k = im.width / 636
    return im.crop(tuple(round(v * k) for v in c[2:]))


def sheet(rows):
    """Every row fills the width, then the whole sheet is scaled to fit 1200 x 900."""
    done, W = [], 1600
    for row in rows:
        ims = [crop(c) for c in row]
        h = (W - GAP * (len(ims) - 1)) / sum(i.width / i.height for i in ims)
        done.append([i.resize((round(h * i.width / i.height), round(h)), Image.LANCZOS) for i in ims])
    H = sum(r[0].height for r in done) + GAP * (len(done) - 1)
    im, y = Image.new('RGB', (W, H), BG), 0
    for r in done:
        x = 0
        for i in r:
            im.paste(i, (x, y))
            x += i.width + GAP
        y += r[0].height + GAP
    k = min(1200 / W, 900 / H)
    im = im.resize((round(W * k), round(H * k)), Image.LANCZOS)
    out = Image.new('RGB', (1200, 900), BG)
    out.paste(im, ((1200 - im.width) // 2, (900 - im.height) // 2))
    return out


def save(im, path, fmt):
    for q in range(82, 30, -4):
        b = io.BytesIO()
        im.save(b, fmt, quality=q, **({'method': 6} if fmt == 'WEBP' else {'optimize': True, 'progressive': True}))
        if len(b.getvalue()) < LIMIT:
            path.write_bytes(b.getvalue())
            return
    raise SystemExit(f'{path.name}: too big')


OUT.mkdir(parents=True, exist_ok=True)
for name, rows in FIGS.items():
    im = sheet(rows)
    for size in (1200, 600):
        out = im.resize((size, size * 3 // 4), Image.LANCZOS) if size != 1200 else im
        save(out, OUT / f'{name}-{size}.webp', 'WEBP')
        save(out, OUT / f'{name}-{size}.jpg', 'JPEG')
