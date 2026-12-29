from app.validators.evidence import validate_evidence, find_span, verify_requirement_evidence


def test_valid_evidence():
    src = "We need a dashboard for sales reps."
    q = "dashboard for sales reps"
    span = find_span(src, q)
    assert span is not None
    assert validate_evidence(src, q, span[0], span[1]) is True


def test_quote_not_found():
    src = "We need a dashboard."
    assert find_span(src, "mobile app") is None


def test_incorrect_positions():
    src = "We need a dashboard."
    q = "dashboard"
    assert validate_evidence(src, q, 0, 9) is False


def test_missing_evidence_on_confirmed():
    src = "We need a dashboard."
    assert verify_requirement_evidence(src, []) is False
