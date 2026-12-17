"""Compose App Store screenshots: caption on brand background + app screen. Outputs 6.9" (1320x2868) and 6.5" (1284x2778)."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

RAW, OUT = Path(sys.argv[1]), Path(sys.argv[2])
SHOTS = [
    ('home', 'Trusted local pros,', 'right in your neighbourhood'),
    ('explore', 'Compare before', 'you choose'),
    ('profile', 'Real reviews, real', 'experience, real prices'),
    ('profile-credentials', 'Certificates and awards,', 'shown clearly'),
    ('chat', 'Chat in the app.', 'Your number stays private.'),
    ('pro-dashboard', 'For professionals: show', 'when you are available'),
    ('pro-credentials', 'Build your profile', 'like a resume'),
]
NAVY, TEAL, WHITE, MINT = (23, 43, 77), (15, 118, 110), (255, 255, 255), (203, 237, 231)
FONT = 'C:/Windows/Fonts/segoeuib.ttf'
FONT2 = 'C:/Windows/Fonts/segoeui.ttf'

def rounded(im, r):
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, *im.size], r, fill=255)
    out = im.convert('RGBA'); out.putalpha(m); return out

def make(name, l1, l2, W, H, idx):
    bg = Image.new('RGB', (W, H), TEAL if idx % 2 == 0 else NAVY)
    d = ImageDraw.Draw(bg)
    s = W / 1320
    f1 = ImageFont.truetype(FONT, int(92 * s))
    y = int(170 * s)
    for i, line in enumerate((l1, l2)):
        w = d.textlength(line, font=f1)
        d.text(((W - w) / 2, y + i * int(118 * s)), line, font=f1, fill=WHITE if i == 0 else MINT)
    shot = Image.open(RAW / f'{name}.png').convert('RGB')
    sw = int(W * 0.84); sh = int(shot.height * sw / shot.width)
    shot = shot.resize((sw, sh), Image.LANCZOS)
    frame_pad = int(22 * s)
    fw, fh = sw + 2 * frame_pad, sh + 2 * frame_pad
    x0, y0 = (W - fw) // 2, int(520 * s)
    shadow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle([x0, y0 + 20, x0 + fw, y0 + fh + 20], int(110 * s), fill=(0, 0, 0, 90))
    bg.paste(shadow.filter(ImageFilter.GaussianBlur(30 * s)), (0, 0), shadow.filter(ImageFilter.GaussianBlur(30 * s)))
    frame = rounded(Image.new('RGB', (fw, fh), (12, 20, 33)), int(110 * s))
    bg.paste(frame, (x0, y0), frame)
    scr = rounded(shot, int(90 * s))
    bg.paste(scr, (x0 + frame_pad, y0 + frame_pad), scr)
    return bg  # bottom of the phone runs off the canvas on purpose

for size, (W, H) in {'6.9-inch_1320x2868': (1320, 2868), '6.5-inch_1284x2778': (1284, 2778)}.items():
    d = OUT / size; d.mkdir(parents=True, exist_ok=True)
    for i, (n, a, b) in enumerate(SHOTS):
        make(n, a, b, W, H, i).save(d / f'{i + 1:02d}-{n}.png', optimize=True)
    print('wrote', d)
