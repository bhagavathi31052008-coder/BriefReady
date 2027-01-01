import json

import pytest

from app.services.refinement import parse_refinement_output

SOURCE = "We need a task tracker with user login and a project board."


def _refine_json(confirmed_evidence):
    return json.dumps(
        {
            "project_title": "Task Tracker",
            "summary": "A task tracker.",
            "confirmed": [{"statement": "Task tracker", "evidence": confirmed_evidence}],
            "unclear": [],
            "missing": [],
            "questions": [],
            "deliverables": [],
        }
    )


def test_parse_refinement_string_evidence():
    brief = parse_refinement_output(_refine_json(["task tracker"]), SOURCE)
    assert len(brief.confirmed) == 1
    assert brief.confirmed[0].evidence[0].quote == "task tracker"
    assert brief.confirmed[0].evidence[0].start == SOURCE.index("task tracker")


def test_parse_refinement_dict_evidence():
    brief = parse_refinement_output(
        _refine_json([{"quote": "project board"}]), SOURCE
    )
    assert len(brief.confirmed) == 1
    assert brief.confirmed[0].evidence[0].quote == "project board"
    assert brief.confirmed[0].evidence[0].start == SOURCE.index("project board")


def test_parse_refinement_dict_evidence_with_span_fields():
    brief = parse_refinement_output(
        _refine_json([{"quote": "user login", "start": 1, "end": 2}]), SOURCE
    )
    assert brief.confirmed[0].evidence[0].quote == "user login"


def test_parse_refinement_skips_malformed_evidence():
    # non-string/non-dict item and item without a quote field are skipped
    brief = parse_refinement_output(
        _refine_json(["task tracker", 123, {"nope": "x"}]), SOURCE
    )
    assert len(brief.confirmed) == 1
    assert [e.quote for e in brief.confirmed[0].evidence] == ["task tracker"]


def test_parse_refinement_all_evidence_unverified_raises():
    with pytest.raises(ValueError):
        parse_refinement_output(_refine_json([{"quote": "does not exist anywhere"}]), SOURCE)


def test_parse_refinement_empty_evidence_list_ok():
    brief = parse_refinement_output(_refine_json([]), SOURCE)
    assert len(brief.confirmed) == 1
    assert brief.confirmed[0].evidence == []