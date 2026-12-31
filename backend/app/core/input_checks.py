import re

from fastapi import HTTPException, Request

# Ein Backslash davor würde aus \u0000 gewöhnlichen Text machen.
_ESCAPED_NUL = re.compile(rb"(?<!\\)(?:\\\\)*\\u0000")


async def reject_nul_characters(request: Request) -> None:
    # PostgreSQL kann NUL-Zeichen nicht speichern und würde erst dort mit 500 scheitern.
    has_nul = any("\x00" in value for value in request.query_params.values())
    is_upload = request.headers.get("content-type", "").startswith("multipart/")
    if not has_nul and not is_upload:
        has_nul = _ESCAPED_NUL.search(await request.body()) is not None
    if has_nul:
        raise HTTPException(422, "Die Eingabe enthält ein nicht erlaubtes NUL-Zeichen.")
