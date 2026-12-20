"""Renders exercise card pictures from the real 3D hands.
Usage: npm run dev -- --port 5179  (in another terminal), then: python3 scripts/render-thumbs.py
Needs: pip install playwright pillow, and Chrome."""
import asyncio, io, sys
from PIL import Image
from playwright.async_api import async_playwright

URL = 'http://localhost:5179/dev/lab.html'
CHROME = sys.argv[1] if len(sys.argv) > 1 else '/usr/bin/google-chrome'
SHOTS = {
    'fist-edge-palm': ('table', 0, 'EDGE', 'FIST'),
    'rock-bunny': ('up', .22, 'FIST', 'BUNNY'),
    'thumb-switch': ('side', .15, 'FIST', 'THUMB'),
    'finger-fan': ('up', .22, 'CLOSED', 'SPREAD'),
    'one-two': ('up', .22, 'ONE', 'BUNNY'),
    'rings': ('up', .6, 'I', 'I'),
}

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width': 720, 'height': 600}, device_scale_factor=1)
        await pg.goto(URL + '?w=720&h=600')
        await pg.wait_for_function('window.lab', timeout=30000)
        await pg.evaluate('window.lab.ready')
        for name, (st, yaw, l, r) in SHOTS.items():
            await pg.evaluate(f"window.lab.show('{st}',{yaw},'{l}','{r}')")
            await pg.wait_for_timeout(2500)
            png = await pg.screenshot(clip={'x': 0, 'y': 70, 'width': 720, 'height': 530})
            Image.open(io.BytesIO(png)).convert('RGB').save(f'public/thumbs/{name}.webp', quality=82, method=6)
            print('saved', name)
        await b.close()

asyncio.run(main())
