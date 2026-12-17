"""Small WebP copies of the Green Days linocut prints for the case-study exhibit.

    python3 scripts/snapshot-green-days-prints.py <path to code/green-days>

Reads public/assets/produce/{print}@2x.png and {print}-off@2x.png from the app
repo (the -off file is the app's own faded off-season print) and writes 240px
WebP files to assets/greendays-exhibit/prints/. Run after snapshot-green-days.mjs,
which lists the prints in data.json.
"""
import json, os, sys
from PIL import Image

app = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '../green-days')
data = json.load(open('assets/greendays-exhibit/data.json'))
out = 'assets/greendays-exhibit/prints'
os.makedirs(out, exist_ok=True)
total = 0
for p in sorted({it['print'] for it in data['items']}):
    for suffix in ('', '-off'):
        src = os.path.join(app, 'public/assets/produce', f'{p}{suffix}@2x.png')
        im = Image.open(src).convert('RGB').resize((240, 240), Image.LANCZOS)
        dst = os.path.join(out, f'{p}{suffix}.webp')
        im.save(dst, 'WEBP', quality=78, method=6)
        total += os.path.getsize(dst)
print('prints', len(os.listdir(out)), 'bytes', total)
