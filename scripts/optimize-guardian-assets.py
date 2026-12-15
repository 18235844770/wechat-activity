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

    for index, guardian in enumerate(guardians, start=1):
        source = ROOT / guardian["asset"]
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
        if index % 25 == 0:
            print(f"Optimized: {index}/{len(guardians)}")

    DATA_FILE.write_text(json.dumps(guardians, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    metadata = {guardian["id"]: guardian for guardian in guardians}
    JS_FILE.write_text(
        "window.GUARDIAN_META_DATA = "
        + json.dumps(metadata, ensure_ascii=False, indent=2)
        + ";\n",
        encoding="utf-8",
    )
    print(f"Guardian cards ready: {len(guardians)}")


if __name__ == "__main__":
    main()
