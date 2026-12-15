from pathlib import Path

from pypdf import PdfReader


MAX_CHARS_PER_DOCUMENT = 20000

# path -> (mtime, text)
_cache: dict[str, tuple[float, str]] = {}


def extract_text(path: str) -> str:
    """Return the text of a PDF file. Returns "" if the text cannot be read."""

    file_path = Path(path)

    if not file_path.exists():
        return ""

    try:
        mtime = file_path.stat().st_mtime
    except OSError:
        return ""

    cached = _cache.get(str(file_path))

    if cached and cached[0] == mtime:
        return cached[1]

    parts: list[str] = []
    total = 0

    try:
        reader = PdfReader(str(file_path))

        for page in reader.pages:
            try:
                parts.append(page.extract_text() or "")
            except Exception:
                continue

            total += len(parts[-1])

            if total >= MAX_CHARS_PER_DOCUMENT:
                break
    except Exception:
        return ""

    text = "\n".join(parts).strip()
    text = text[:MAX_CHARS_PER_DOCUMENT]

    _cache[str(file_path)] = (mtime, text)

    return text
