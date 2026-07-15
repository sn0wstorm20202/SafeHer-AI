from pydantic import BaseModel, Field
from typing import List, Optional

class AssistantRequest(BaseModel):
    query: str
    context: Optional[str] = None

class AssistantResponse(BaseModel):
    answer: str
    needs_human_review: bool
    route_confidence_score: float = Field(ge=0.0, le=1.0)
    sources_used: List[str]
    assumptions: List[str]
