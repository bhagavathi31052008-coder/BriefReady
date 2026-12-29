from fastapi import APIRouter, HTTPException

from app.core.config import settings
from app.core.llm import OpenAICompatibleAdapter
from app.models.schemas import BriefCreate, BriefResponse
from app.services.analysis import analyze_from_create

router = APIRouter()


@router.post("/briefs", response_model=BriefResponse)
def create_brief(payload: BriefCreate):
    adapter = OpenAICompatibleAdapter(
        api_key=settings.llm_api_key,
        base_url=settings.llm_base_url,
        model=settings.llm_model,
    )
    try:
        return analyze_from_create(payload, adapter)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Analysis failed")
