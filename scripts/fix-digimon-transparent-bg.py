import json
from collections import deque
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parent.parent
DATA_FILE = ROOT / "guardian-data.json"
OUTPUT_DIR = ROOT / "assets" / "fortune" / "guardian-cards"
CANVAS_SIZE = 320


def is_background_pixel(pixel):
    r, g, b, a = pixel
    if a < 8:
        return True
    # Digi API images often come on pure white or slightly compressed white cards.
    if r >= 218 and g >= 218 and b >= 218 and max(r, g, b) - min(r, g, b) <= 42:
        return True
    return False


def transparentize_connected_background(image):
    image = image.convert("RGBA")
    width, height = image.size
    pixels = image.load()
    visited = bytearray(width * height)
    queue = deque()

    def push(x, y):
        index = y * width + x
        if visited[index]:
            return
        if not is_background_pixel(pixels[x, y]):
            return
        visited[index] = 1
        queue.append((x, y))

    for x in range(width):
        push(x, 0)
        push(x, height - 1)
    for y in range(height):
        push(0, y)
        push(width - 1, y)

    while queue:
        x, y = queue.popleft()
        r, g, b, _ = pixels[x, y]
        pixels[x, y] = (r, g, b, 0)
        if x > 0:
            push(x - 1, y)
        if x + 1 < width:
            push(x + 1, y)
        if y > 0:
            push(x, y - 1)
        if y + 1 < height:
            push(x, y + 1)

    # Clean thin white antialias halos that touch the transparent background.
    for _ in range(2):
        to_clear = []
        for y in range(1, height - 1):
            for x in range(1, width - 1):
                r, g, b, a = pixels[x, y]
                if a < 8 or not (r >= 226 and g >= 226 and b >= 226):
                    continue
                if any(pixels[nx, ny][3] < 8 for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))):
                    to_clear.append((x, y))
        for x, y in to_clear:
            r, g, b, _ = pixels[x, y]
            pixels[x, y] = (r, g, b, 0)

    return image


def source_for(guardian):
    guardian_id = guardian["id"]
    candidates = [
        ROOT / "assets" / "fortune" / "digimon" / f"{guardian_id}.png",
        ROOT / "assets" / "fortune" / "guardians" / f"{guardian_id}.png",
        ROOT / guardian["asset"],
    ]
    for candidate in candidates:
        if candidate.exists():
            return candidate
    raise FileNotFoundError(guardian["asset"])


def save_card(source, destination):
    with Image.open(source) as image:
        image = transparentize_connected_background(image)
        image.thumbnail((CANVAS_SIZE, CANVAS_SIZE), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (CANVAS_SIZE, CANVAS_SIZE), (0, 0, 0, 0))
        left = (CANVAS_SIZE - image.width) // 2
        top = (CANVAS_SIZE - image.height) // 2
        canvas.alpha_composite(image, (left, top))
        canvas.save(destination, "WEBP", quality=82, method=6, exact=True)


def main():
    guardians = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    fixed = 0
    for guardian in guardians:
        if guardian.get("series") != "digimon":
            continue
        destination = OUTPUT_DIR / f"{guardian['id']}.webp"
        save_card(source_for(guardian), destination)
        guardian["asset"] = f"assets/fortune/guardian-cards/{guardian['id']}.webp"
        fixed += 1
    DATA_FILE.write_text(json.dumps(guardians, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (ROOT / "guardian-data.js").write_text(
        "window.GUARDIAN_META_DATA = "
        + json.dumps({guardian["id"]: guardian for guardian in guardians}, ensure_ascii=False, indent=2)
        + ";\n",
        encoding="utf-8",
    )
    print(f"Transparent Digimon cards fixed: {fixed}")


if __name__ == "__main__":
    main()
