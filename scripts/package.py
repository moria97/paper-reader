"""Package only the extension's runtime files into a store-ready ZIP."""

import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
EXTENSION = ROOT / "paper-translator"
RUNTIME = {
    "manifest.json", "background.js", "api.mjs", "cache.mjs", "content.js",
    "popup.html", "popup.js", "options.html", "options.js", "ui.css",
}


def main():
    manifest = json.loads((EXTENSION / "manifest.json").read_text(encoding="utf-8"))
    files = RUNTIME | set(manifest["icons"].values()) | set(manifest["action"]["default_icon"].values())
    files |= {manifest["background"]["service_worker"], manifest["action"]["default_popup"], manifest["options_page"]}
    for name in files:
        path = (EXTENSION / name).resolve()
        if not path.is_relative_to(EXTENSION.resolve()) or not path.is_file():
            raise ValueError(f"Missing or invalid runtime file: {name}")
    destination = ROOT / "dist" / f"paper-reader-{manifest['version']}.zip"
    destination.parent.mkdir(exist_ok=True)
    with ZipFile(destination, "w", compression=ZIP_DEFLATED) as archive:
        for name in sorted(files):
            archive.write(EXTENSION / name, arcname=name)
    with ZipFile(destination) as archive:
        assert archive.testzip() is None
        assert "manifest.json" in archive.namelist()
        assert set(archive.namelist()) == files
    print(f"Packaged {len(files)} runtime files: {destination.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
