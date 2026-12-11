"""Extract and downsample supplied PPT artwork; never alter the source deck.

Usage: python tools/build_brand_assets.py path/to/supplied.pptx
Only the designated PNG image is decoded; no macros, links or notes are executed.
"""
import hashlib
from io import BytesIO
from pathlib import Path
import sys
from zipfile import ZipFile

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


def build(source):
    with ZipFile(source) as deck:
        entry = deck.getinfo("ppt/media/image1.png")
        if entry.file_size > 10 * 1024 * 1024:
            raise ValueError("Unexpected source image size")
        data = deck.read(entry)
    with Image.open(BytesIO(data)) as original:
        for size, name in ((256, "avocado-artwork.png"), (64, "avocado-favicon.png")):
            image = original.convert("RGBA")
            image.thumbnail((size, size), Image.Resampling.LANCZOS)
            image.save(ROOT / "static" / "img" / name, optimize=True)
    print("Source artwork SHA-256:", hashlib.sha256(data).hexdigest())


if __name__ == "__main__":
    build(Path(sys.argv[1]))
