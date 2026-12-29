import json

from app.models.schemas import BriefCreate
from app.services.analysis import analyze, parse_llm_output

SRC = "We need a dashboard for sales reps to track leads; integrate with Salesforce."


class FakeAdapter:
    def __init__(self, output):
        self.output = output

    def complete(self, system, user):
        return self.output


def test_malformed_llm_output():
    try:
        parse_llm_output("{bad json", SRC)
        assert False
    except ValueError:
        pass


def test_successful_analysis_mocked():
    payload = {
        "project_title": "Sales Dashboard",
        "summary": "Dashboard for leads.",
        "confirmed": [{"statement": "Track leads", "evidence": ["track leads"]}],
        "unclear": [{"statement": "Salesforce integration scope", "evidence": ["integrate with Salesforce"]}],
        "missing": [{"statement": "Budget"}],
        "questions": [{"question": "What is the budget?", "priority": "high", "related": []}],
        "deliverables": [{"item": "Dashboard", "completion_criteria": "Working UI"}],
    }
    adapter = FakeAdapter(json.dumps(payload))
    result = analyze(SRC, adapter)
    assert result.project_title == "Sales Dashboard"
    assert len(result.confirmed) == 1
    assert result.confirmed[0].evidence[0].start == SRC.find("track leads")


def test_invalid_input():
    try:
        analyze("short", FakeAdapter("{}"))
        assert False
    except ValueError:
        pass
