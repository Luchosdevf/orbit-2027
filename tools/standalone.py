"""Pack the local artwork, styling, font and code into one portable HTML."""
from pathlib import Path
import sys
import re
import base64

root = Path(__file__).resolve().parents[1]
page = (root / "index.html").read_text()
css = (root / "style.css").read_text()
js = (root / "orbit.js").read_text()
license = (root / "assets/Inter-OFL.txt").read_text()
page = page.replace('<link rel="stylesheet" href="style.css">', f"<style>\n{css}</style>")
page = re.sub(r'  <script defer src="orbit\.js(?:\?[^"]*)?"></script>\n', "", page)
page = page.replace("</body>", f"<script>\n{js}</script>\n</body>")
page = page.replace("</head>", f'<script type="text/plain" id="inter-license">{license}</script>\n</head>')
media = {".svg":"image/svg+xml", ".woff2":"font/woff2", ".webp":"image/webp"}
for asset in (root / "assets").iterdir():
    if asset.suffix in media:
        data = base64.b64encode(asset.read_bytes()).decode("ascii")
        page = page.replace(f"assets/{asset.name}",f"data:{media[asset.suffix]};base64,{data}")
dest = Path(sys.argv[1]) if len(sys.argv)>1 else root / "Orbit-2027.html"
dest.write_text(page)
print(dest, dest.stat().st_size, "bytes")
