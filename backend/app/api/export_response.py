import re
from urllib.parse import quote

from fastapi.responses import StreamingResponse


def file_download(content: bytes, media_type: str, topic: str, suffix: str) -> StreamingResponse:
    filename = re.sub(r'[\\/:*?"<>|\s\x00-\x1f\x7f]', "_", topic) + suffix
    # HTTP-Header sind auf Latin-1 beschränkt; der volle Name steht daher kodiert in filename*.
    ascii_filename = re.sub(r"[^\x20-\x7e]", "_", filename)
    disposition = f"attachment; filename=\"{ascii_filename}\"; filename*=UTF-8''{quote(filename, safe='')}"
    return StreamingResponse(
        iter([content]), media_type=media_type, headers={"Content-Disposition": disposition},
    )
