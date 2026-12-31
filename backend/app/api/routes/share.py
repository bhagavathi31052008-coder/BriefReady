from fastapi import APIRouter, Depends, Header, HTTPException, Query

from app.core.database import create_share_token, get_brief, get_share_token, revoke_share_token, get_brief_owner
from app.core.security import verify_token
from app.models.schemas import BriefResponse

router = APIRouter()


def current_user(authorization: str | None = Header(default=None)) -> str | None:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    return verify_token(authorization.split(" ", 1)[1])


@router.post("/briefs/{brief_id}/share")
def create_share(brief_id: str, expires_at: str | None = Query(default=None), user_id: str | None = Depends(current_user)):
    if user_id is None:
        raise HTTPException(status_code=401, detail="Authentication required")
    owner = get_brief_owner(brief_id)
    if owner is not None and owner != user_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    token = create_share_token(brief_id, expires_at=expires_at)
    return {"token": token, "url": f"/shared/{token}"}


@router.get("/shared/{token}", response_model=BriefResponse)
def get_shared_brief(token: str):
    info = get_share_token(token)
    if info is None:
        raise HTTPException(status_code=404, detail="Share link not found or expired")
    data = get_brief(info["brief_id"])
    if data is None:
        raise HTTPException(status_code=404, detail="Brief not found")
    result = BriefResponse(**data["result"])
    result.id = data["id"]
    result.raw_request = data["raw_request"]
    return result


@router.delete("/briefs/{brief_id}/share/{token}")
def revoke_share(brief_id: str, token: str, user_id: str | None = Depends(current_user)):
    if user_id is None:
        raise HTTPException(status_code=401, detail="Authentication required")
    ok = revoke_share_token(token)
    if not ok:
        raise HTTPException(status_code=404, detail="Share token not found")
    return {"revoked": True}