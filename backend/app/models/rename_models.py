from typing import Annotated

from pydantic import BaseModel, StringConstraints

Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=255)]


class RenameRequest(BaseModel):
    title: Title


class RenameResponse(BaseModel):
    title: str
