import json
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parent.parent
DATA_FILE = ROOT / "guardian-data.json"
JS_FILE = ROOT / "guardian-data.js"
OUTPUT_DIR = ROOT / "assets" / "fortune" / "guardian-cards"
CANVAS_SIZE = 320


def main():
    guardians = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    converted = 0

    for guardian in guardians:
        asset = guardian.get("asset", "")
        if not asset.startswith("assets/fortune/digimon/"):
            continue
        source = ROOT / asset
        output = OUTPUT_DIR / f"{guardian['id']}.webp"
        with Image.open(source) as image:
            image = image.convert("RGBA")
            image.thumbnail((CANVAS_SIZE, CANVAS_SIZE), Image.Resampling.LANCZOS)
            canvas = Image.new("RGBA", (CANVAS_SIZE, CANVAS_SIZE), (0, 0, 0, 0))
            left = (CANVAS_SIZE - image.width) // 2
            top = (CANVAS_SIZE - image.height) // 2
            canvas.alpha_composite(image, (left, top))
            canvas.save(output, "WEBP", quality=78, method=6, exact=True)
        guardian["asset"] = f"assets/fortune/guardian-cards/{guardian['id']}.webp"
        converted += 1

    DATA_FILE.write_text(json.dumps(guardians, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    JS_FILE.write_text(
        "window.GUARDIAN_META_DATA = "
        + json.dumps({guardian["id"]: guardian for guardian in guardians}, ensure_ascii=False, indent=2)
        + ";\n",
        encoding="utf-8",
    )
    print(f"Converted Digimon assets: {converted}")
    print(f"Guardian cards ready: {len(guardians)}")


if __name__ == "__main__":
    main()
