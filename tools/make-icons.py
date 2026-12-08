import sys
from PIL import Image, ImageDraw
out = sys.argv[1]
for size in (192, 512):
    s = size / 512
    im = Image.new('RGB', (size, size), '#0f1419')
    d = ImageDraw.Draw(im)
    w = max(2, round(28 * s))
    P = lambda pts: [(round(x * s), round(y * s)) for x, y in pts]
    d.line(P([(96, 368), (416, 368)]), fill='#2dd4bf', width=w)
    d.line(P([(128, 368), (128, 224), (256, 128), (384, 224), (384, 368)]), fill='#2dd4bf', width=w, joint='curve')
    d.line(P([(208, 368), (208, 280), (304, 280), (304, 368)]), fill='#fb923c', width=w, joint='curve')
    im.save(f'{out}/icon-{size}.png')
print('ok')
