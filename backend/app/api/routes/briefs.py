from fastapi import APIRouter, HTTPException

from app.core.config import settings
from app.core.database import get_brief, init_db, save_brief
from app.core.llm import OpenAICompatibleAdapter
from app.models.schemas import BriefCreate, BriefResponse
from app.services.analysis import analyze_from_create

router = APIRouter()


@router.on_event("startup")
def startup():
    init_db()


@router.post("/briefs", response_model=BriefResponse)
def create_brief(payload: BriefCreate):
    adapter = OpenAICompatibleAdapter(
        api_key=settings.llm_api_key,
        base_url=settings.llm_base_url,
        model=settings.llm_model,
    )
    try:
        result = analyze_from_create(payload, adapter)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Analysis failed")

    result.raw_request = payload.raw_request

    try:
        brief_id = save_brief(payload.raw_request, result.model_dump_json())
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to save brief")

    result.id = brief_id
    return result


@router.get("/briefs/{brief_id}", response_model=BriefResponse)
def get_brief_endpoint(brief_id: str):
    try:
        data = get_brief(brief_id)
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to retrieve brief")
    if data is None:
        raise HTTPException(status_code=404, detail="Brief not found")
    result = BriefResponse(**data["result"])
    result.id = data["id"]
    result.raw_request = data["raw_request"]
    return result
