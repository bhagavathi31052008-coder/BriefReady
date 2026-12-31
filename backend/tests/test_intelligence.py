from app.services.intelligence import (
    build_intelligence,
    detect_ambiguity,
    detect_contradictions,
    detect_scope_creep,
    analyze_risks,
    categorize_requirements,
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


def test_contradiction_detection():
    result = detect_contradictions("The app must be real-time and must not be real-time.")
    assert result
    assert result[0].statement_a
    assert result[0].statement_b
    assert result[0].explanation