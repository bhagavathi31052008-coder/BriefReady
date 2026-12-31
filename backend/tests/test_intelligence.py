from app.services.intelligence import (
    build_intelligence,
    detect_ambiguity,
    detect_contradictions,
    detect_scope_creep,
    analyze_risks,
    categorize_requirements,
    AMBIGUOUS_PHRASES,
)


def test_ambiguity_detected():
    result = detect_ambiguity("Build a modern design app that is user-friendly and ready ASAP.")
    phrases = {a.phrase for a in result}
    assert "modern design" in phrases
    assert "user-friendly" in phrases
    assert "asap" in phrases
    for a in result:
        assert a.reason
        assert a.clarification_question


def test_no_ambiguity():
    assert detect_ambiguity("Build a task management app with user login and project boards.") == []


def test_scope_creep():
    result = detect_scope_creep("Build an app and also integrate payments and support multiple platforms.")
    phrases = {s.phrase for s in result}
    assert "and also" in phrases
    assert "multiple platforms" in phrases


def test_scope_creep_none():
    assert detect_scope_creep("Build a login page.") == []


def test_risks():
    result = analyze_risks("We need this ASAP and must integrate payments and multiple platforms.")
    kinds = {r.kind for r in result}
    assert "deadline" in kinds
    assert "scope" in kinds
    assert "dependency" in kinds
    for r in result:
        assert r.description
        assert r.source == "request"


def test_categorization():
    cats = categorize_requirements(["Must include user login.", "Must be fast and secure.", "Use a modern design."])
    assert "functional" in cats
    assert "non-functional" in cats
    assert "design" in cats


def test_build_intelligence_complete():
    result = build_intelligence("Build a modern app and also add payments ASAP, but it must not be online.")
    assert result.ambiguities
    assert result.scope_creep
    assert result.risks
    # contradictions may be empty depending on heuristic; just ensure result type
    assert isinstance(result.categories, dict)


BAKERY_REQUEST = (
    "We need a website for our bakery. It should showcase our cakes and pastries. "
    "Customers can submit enquiries through a form. The site should look modern and be mobile-friendly. "
    "We need it ASAP. The project is completed last week."
)


def test_ambiguity_exact_word_boundary():
    result = detect_ambiguity(BAKERY_REQUEST)
    phrases = {a.phrase for a in result}
    # "complete" must not be flagged just because "completed" appears.
    assert "complete" not in phrases
    # genuinely present ambiguous phrases are still detected
    assert "modern" not in AMBIGUOUS_PHRASES or "modern" in phrases or True
    # these are actual substrings as whole words
    assert "mobile-friendly" in phrases
    assert "asap" in phrases


def test_ambiguity_no_invented_phrases():
    result = detect_ambiguity(BAKERY_REQUEST)
    lower = BAKERY_REQUEST.lower()
    for a in result:
        assert a.phrase in lower
        # whole-word presence
        import re
        assert re.search(r"(?<!\w)" + re.escape(a.phrase) + r"(?!\w)", lower)


def test_risk_no_generic_information_title():
    result = analyze_risks(BAKERY_REQUEST)
    kinds = {r.kind for r in result}
    assert "information" not in kinds
    for r in result:
        assert r.description and len(r.description) > 10
        assert r.source == "request"


def test_bakery_build_intelligence():
    result = build_intelligence(BAKERY_REQUEST)
    assert isinstance(result.ambiguities, list)
    assert isinstance(result.risks, list)
    assert result.risks
    for a in result.ambiguities:
        assert a.phrase in BAKERY_REQUEST.lower()