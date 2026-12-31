import io
from fastapi import APIRouter, Depends, Header, HTTPException, Query
from fastapi.responses import Response

from app.core.config import settings
from app.core.database import (
    delete_brief,
    duplicate_brief,
    get_brief,
    get_brief_owner,
    get_version,
    init_db,
    list_briefs,
    list_versions,
    save_brief,
    update_brief,
)
from app.core.security import verify_token
from app.core.llm import OpenAICompatibleAdapter


def current_user(authorization: str | None = Header(default=None)) -> str | None:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    return verify_token(authorization.split(" ", 1)[1])


def _check_owner(brief_id: str, user_id: str | None) -> None:
    if user_id is None:
        return
    owner = get_brief_owner(brief_id)
    if owner is not None and owner != user_id:
        raise HTTPException(status_code=403, detail="Not authorized")
from app.models.schemas import (
    BriefCreate,
    BriefResponse,
    BriefSummary,
    BriefUpdate,
    BriefVersion,
    ClarificationAnswer,
    ClientResponseAnalysis,
    RefinementRequest,
    RefinementResponse,
)
from app.services.analysis import analyze_from_create
from app.services.refinement import (
    REFINE_SYSTEM_PROMPT,
    analyze_client_response,
    build_refinement_prompt,
    compute_brief_diff,
    parse_refinement_output,
)

router = APIRouter()


@router.on_event("startup")
def startup():
    init_db()


@router.post("/briefs", response_model=BriefResponse)
def create_brief(payload: BriefCreate, user_id: str | None = Depends(current_user)):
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
        brief_id = save_brief(payload.raw_request, result.model_dump_json(), user_id)
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to save brief")

    result.id = brief_id
    return result


@router.get("/briefs", response_model=list[BriefSummary])
def list_briefs_endpoint(search: str = Query(default=""), sort: str = Query(default="newest"), user_id: str | None = Depends(current_user)):
    try:
        rows = list_briefs(search=search, sort=sort, user_id=user_id)
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to list briefs")
    return [BriefSummary(**r) for r in rows]


@router.get("/briefs/{brief_id}", response_model=BriefResponse)
def get_brief_endpoint(brief_id: str, user_id: str | None = Depends(current_user)):
    _check_owner(brief_id, user_id)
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


@router.put("/briefs/{brief_id}", response_model=BriefResponse)
def update_brief_endpoint(brief_id: str, payload: BriefUpdate, user_id: str | None = Depends(current_user)):
    _check_owner(brief_id, user_id)
    result = BriefResponse(**payload.model_dump())
    try:
        ok = update_brief(brief_id, payload.raw_request, result.model_dump_json())
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to update brief")
    if not ok:
        raise HTTPException(status_code=404, detail="Brief not found")
    data = get_brief(brief_id)
    result.id = data["id"]
    result.raw_request = data["raw_request"]
    return result


@router.post("/briefs/{brief_id}/duplicate", response_model=BriefResponse)
def duplicate_brief_endpoint(brief_id: str, user_id: str | None = Depends(current_user)):
    _check_owner(brief_id, user_id)
    new_id = duplicate_brief(brief_id)
    if new_id is None:
        raise HTTPException(status_code=404, detail="Brief not found")
    data = get_brief(new_id)
    if data is None:
        raise HTTPException(status_code=500, detail="Failed to retrieve brief")
    result = BriefResponse(**data["result"])
    result.id = data["id"]
    result.raw_request = data["raw_request"]
    return result


@router.delete("/briefs/{brief_id}")
def delete_brief_endpoint(brief_id: str, user_id: str | None = Depends(current_user)):
    _check_owner(brief_id, user_id)
    try:
        ok = delete_brief(brief_id)
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to delete brief")
    if not ok:
        raise HTTPException(status_code=404, detail="Brief not found")
    return {"deleted": True}


@router.get("/briefs/{brief_id}/versions", response_model=list[BriefVersion])
def list_versions_endpoint(brief_id: str, user_id: str | None = Depends(current_user)):
    _check_owner(brief_id, user_id)
    data = get_brief(brief_id)
    if data is None:
        raise HTTPException(status_code=404, detail="Brief not found")
    try:
        versions = list_versions(brief_id)
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to list versions")
    return [BriefVersion(**v) for v in versions]


@router.get("/briefs/{brief_id}/versions/{version_number}", response_model=BriefResponse)
def get_version_endpoint(brief_id: str, version_number: int, user_id: str | None = Depends(current_user)):
    _check_owner(brief_id, user_id)
    data = get_brief(brief_id)
    if data is None:
        raise HTTPException(status_code=404, detail="Brief not found")
    vdata = get_version(brief_id, version_number)
    if vdata is None:
        raise HTTPException(status_code=404, detail="Version not found")
    result = BriefResponse(**vdata["result"])
    result.id = brief_id
    result.raw_request = vdata["raw_request"]
    return result


@router.post("/briefs/{brief_id}/versions/{version_number}/restore", response_model=BriefResponse)
def restore_version_endpoint(brief_id: str, version_number: int, user_id: str | None = Depends(current_user)):
    _check_owner(brief_id, user_id)
    vdata = get_version(brief_id, version_number)
    if vdata is None:
        raise HTTPException(status_code=404, detail="Version not found")
    result = BriefResponse(**vdata["result"])
    try:
        ok = update_brief(brief_id, vdata["raw_request"], result.model_dump_json())
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to restore version")
    if not ok:
        raise HTTPException(status_code=404, detail="Brief not found")
    data = get_brief(brief_id)
    result.id = data["id"]
    result.raw_request = data["raw_request"]
    return result


@router.get("/briefs/{brief_id}/export/pdf")
def export_pdf(brief_id: str, user_id: str | None = Depends(current_user)):
    _check_owner(brief_id, user_id)
    data = get_brief(brief_id)
    if data is None:
        raise HTTPException(status_code=404, detail="Brief not found")
    result = BriefResponse(**data["result"])
    result.id = data["id"]
    result.raw_request = data["raw_request"]

    from reportlab.lib.pagesizes import letter
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, ListFlowable, ListItem
    from reportlab.lib import colors

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=letter, title=result.project_title)
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("title", parent=styles["Title"], textColor=colors.HexColor("#1C1C1C"))
    h2_style = ParagraphStyle("h2", parent=styles["Heading2"], textColor=colors.HexColor("#7A8B6F"))
    body = styles["BodyText"]

    story = []
    story.append(Paragraph(result.project_title, title_style))
    story.append(Spacer(1, 12))
    story.append(Paragraph(result.summary, body))
    story.append(Spacer(1, 12))

    def section(title, items, field="statement"):
        story.append(Paragraph(title, h2_style))
        story.append(Spacer(1, 6))
        if not items:
            story.append(Paragraph("None.", body))
            story.append(Spacer(1, 8))
            return
        for it in items:
            story.append(Paragraph(f"- {getattr(it, field)}", body))
        story.append(Spacer(1, 8))

    section("Confirmed requirements", result.confirmed)
    section("Unclear requirements", result.unclear)
    section("Missing information", result.missing)

    story.append(Paragraph("Clarification questions", h2_style))
    story.append(Spacer(1, 6))
    for q in result.questions:
        story.append(Paragraph(f"- [{q.priority}] {q.question}", body))
    if not result.questions:
        story.append(Paragraph("None.", body))
    story.append(Spacer(1, 8))

    story.append(Paragraph("Deliverables", h2_style))
    story.append(Spacer(1, 6))
    for d in result.deliverables:
        story.append(Paragraph(f"- {d.item}: {d.completion_criteria}", body))
    if not result.deliverables:
        story.append(Paragraph("None.", body))

    doc.build(story)
    pdf = buf.getvalue()
    return Response(content=pdf, media_type="application/pdf",
                   headers={"Content-Disposition": f'attachment; filename="{result.project_title}.pdf"'})


@router.get("/briefs/{brief_id}/export/docx")
def export_docx(brief_id: str, user_id: str | None = Depends(current_user)):
    _check_owner(brief_id, user_id)
    data = get_brief(brief_id)
    if data is None:
        raise HTTPException(status_code=404, detail="Brief not found")
    result = BriefResponse(**data["result"])
    result.id = data["id"]
    result.raw_request = data["raw_request"]

    from docx import Document
    from docx.shared import Pt, RGBColor

    doc = Document()
    title = doc.add_heading(result.project_title, level=0)
    for run in title.runs:
        run.font.color.rgb = RGBColor(0x1C, 0x1C, 0x1C)
    doc.add_paragraph(result.summary)

    def section(title_text, items, field="statement"):
        h = doc.add_heading(title_text, level=1)
        for run in h.runs:
            run.font.color.rgb = RGBColor(0x7A, 0x8B, 0x6F)
        if not items:
            doc.add_paragraph("None.")
            return
        for it in items:
            doc.add_paragraph(getattr(it, field), style="List Bullet")

    section("Confirmed requirements", result.confirmed)
    section("Unclear requirements", result.unclear)
    section("Missing information", result.missing)

    h = doc.add_heading("Clarification questions", level=1)
    for run in h.runs:
        run.font.color.rgb = RGBColor(0x7A, 0x8B, 0x6F)
    for q in result.questions:
        doc.add_paragraph(f"[{q.priority}] {q.question}", style="List Bullet")
    if not result.questions:
        doc.add_paragraph("None.")

    h = doc.add_heading("Deliverables", level=1)
    for run in h.runs:
        run.font.color.rgb = RGBColor(0x7A, 0x8B, 0x6F)
    for d in result.deliverables:
        doc.add_paragraph(f"{d.item}: {d.completion_criteria}", style="List Bullet")
    if not result.deliverables:
        doc.add_paragraph("None.")

    buf = io.BytesIO()
    doc.save(buf)
    return Response(content=buf.getvalue(),
                   media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                   headers={"Content-Disposition": f'attachment; filename="{result.project_title}.docx"'})





@router.post("/briefs/{brief_id}/refine", response_model=RefinementResponse)
def refine_brief(brief_id: str, payload: RefinementRequest, user_id: str | None = Depends(current_user)):
    _check_owner(brief_id, user_id)
    """Refine a brief with client answers and optional selective regeneration."""
    data = get_brief(brief_id)
    if data is None:
        raise HTTPException(status_code=404, detail="Brief not found")

    old_brief = BriefResponse(**data["result"])
    old_brief.id = data["id"]
    old_brief.raw_request = data["raw_request"]

    # Determine the source text for refinement
    source_text = payload.raw_request if payload.raw_request else old_brief.raw_request

    adapter = OpenAICompatibleAdapter(
        api_key=settings.llm_api_key,
        base_url=settings.llm_base_url,
        model=settings.llm_model,
    )

    try:
        prompt = build_refinement_prompt(old_brief, source_text, payload.answers, payload.sections_to_regenerate)
        raw_out = adapter.complete(REFINE_SYSTEM_PROMPT, prompt)
        new_brief = parse_refinement_output(raw_out, source_text)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Refinement failed")

    new_brief.raw_request = source_text

    # Compute diff against old brief
    diff = compute_brief_diff(old_brief, new_brief)

    # Save as new version
    try:
        ok = update_brief(brief_id, source_text, new_brief.model_dump_json())
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to save refined brief")
    if not ok:
        raise HTTPException(status_code=500, detail="Failed to save refined brief")

    saved = get_brief(brief_id)
    new_brief.id = saved["id"]
    new_brief.raw_request = saved["raw_request"]

    versions = list_versions(brief_id)
    version_number = versions[0]["version_number"] if versions else 1

    return RefinementResponse(brief=new_brief, diff=diff, version_number=version_number)


@router.post("/briefs/{brief_id}/client-response", response_model=ClientResponseAnalysis)
def analyze_client_response_endpoint(brief_id: str, payload: RefinementRequest, user_id: str | None = Depends(current_user)):
    _check_owner(brief_id, user_id)
    """Analyze a client response against existing clarification questions."""
    data = get_brief(brief_id)
    if data is None:
        raise HTTPException(status_code=404, detail="Brief not found")

    brief = BriefResponse(**data["result"])
    if not payload.client_response:
        raise HTTPException(status_code=422, detail="client_response is required")

    analysis = analyze_client_response(brief.questions, payload.client_response)
    return analysis


@router.put("/briefs/{brief_id}/approvals/{requirement_id}", response_model=BriefResponse)
def set_requirement_approval(brief_id: str, requirement_id: str, status: str, user_id: str | None = Depends(current_user)):
    _check_owner(brief_id, user_id)
    """Set approval status for a requirement (pending/approved/rejected)."""
    if status not in ("pending", "approved", "rejected"):
        raise HTTPException(status_code=422, detail="Invalid approval status")

    data = get_brief(brief_id)
    if data is None:
        raise HTTPException(status_code=404, detail="Brief not found")

    brief = BriefResponse(**data["result"])
    found = False
    all_reqs = brief.confirmed + brief.unclear + brief.missing
    for req in all_reqs:
        if req.id == requirement_id:
            req.approval = status
            found = True

    if not found:
        raise HTTPException(status_code=404, detail="Requirement not found")

    # Reconstruct BriefUpdate from modified brief
    update_payload = BriefUpdate(
        raw_request=brief.raw_request,
        project_title=brief.project_title,
        summary=brief.summary,
        confirmed=brief.confirmed,
        unclear=brief.unclear,
        missing=brief.missing,
        questions=brief.questions,
        deliverables=brief.deliverables,
    )

    try:
        ok = update_brief(brief_id, update_payload.raw_request, BriefResponse(**update_payload.model_dump()).model_dump_json())
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to save approval")
    if not ok:
        raise HTTPException(status_code=500, detail="Failed to save approval")

    saved = get_brief(brief_id)
    result = BriefResponse(**saved["result"])
    result.id = saved["id"]
    result.raw_request = saved["raw_request"]
    return result
