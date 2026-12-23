#!/usr/bin/env python3
"""Resize the SurveyKit mark into Android launcher icons, splash screens, and the iOS app icon."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "icons" / "icon-512.png"
NAVY = (11, 61, 145, 255)

LAUNCHER = {
    "mipmap-mdpi": (48, 108),
    "mipmap-hdpi": (72, 162),
    "mipmap-xhdpi": (96, 216),
    "mipmap-xxhdpi": (144, 324),
    "mipmap-xxxhdpi": (192, 432),
}
SPLASH_PORT = {
    "drawable-port-mdpi": (320, 480),
    "drawable-port-hdpi": (480, 800),
    "drawable-port-xhdpi": (720, 1280),
    "drawable-port-xxhdpi": (960, 1600),
    "drawable-port-xxxhdpi": (1280, 1920),
}
SPLASH_LAND = {
    "drawable-land-mdpi": (480, 320),
    "drawable-land-hdpi": (800, 480),
    "drawable-land-xhdpi": (1280, 720),
    "drawable-land-xxhdpi": (1600, 960),
    "drawable-land-xxxhdpi": (1920, 1280),
}


def fit(src: Image.Image, size: int) -> Image.Image:
    img = src.convert("RGBA")
    img.thumbnail((size, size), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(img, ((size - img.width) // 2, (size - img.height) // 2), img)
    return canvas


def splash(src: Image.Image, size: tuple[int, int]) -> Image.Image:
    canvas = Image.new("RGBA", size, NAVY)
    mark = fit(src, int(min(size) * 0.38))
    canvas.paste(mark, ((size[0] - mark.width) // 2, (size[1] - mark.height) // 2), mark)
    return canvas.convert("RGB")


def main() -> None:
    src = Image.open(SRC)
    android = ROOT / "android" / "app" / "src" / "main" / "res"
    for folder, (launcher, foreground) in LAUNCHER.items():
        dest = android / folder
        dest.mkdir(parents=True, exist_ok=True)
        icon = fit(src, launcher)
        icon.save(dest / "ic_launcher.png")
        icon.save(dest / "ic_launcher_round.png")
        fit(src, foreground).save(dest / "ic_launcher_foreground.png")
    splash(src, (480, 800)).save(android / "drawable" / "splash.png")
    for group in (SPLASH_PORT, SPLASH_LAND):
        for folder, size in group.items():
            dest = android / folder
            dest.mkdir(parents=True, exist_ok=True)
            splash(src, size).save(dest / "splash.png")
    ios_icon = ROOT / "ios" / "App" / "App" / "Assets.xcassets" / "AppIcon.appiconset" / "AppIcon-512@2x.png"
    src.convert("RGB").resize((1024, 1024), Image.Resampling.LANCZOS).save(ios_icon)
    ios_splash = splash(src, (2732, 2732))
    splash_dir = ROOT / "ios" / "App" / "App" / "Assets.xcassets" / "Splash.imageset"
    for name in ("splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"):
        ios_splash.save(splash_dir / name)
    print("Wrote Android launcher icons, splash screens, and the iOS app icon.")


if __name__ == "__main__":
    main()
