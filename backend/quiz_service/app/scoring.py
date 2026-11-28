"""Notation des quiz et classification du résultat (règles pédagogiques)."""
import re
import unicodedata

PASS_SCORE = 7


def band_of(score: int) -> str:
    """7-10 EXCELLENT · 4-6 AVERAGE · 0-3 WEAK."""
    if score >= PASS_SCORE:
        return "EXCELLENT"
    return "AVERAGE" if score >= 4 else "WEAK"


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFD", str(text).lower())
    text = "".join(c for c in text if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ", text)).strip()


def is_correct(qtype: str, correct: list, response: list) -> bool:
    if qtype == "SHORT":
        if not response:
            return False
        given = normalize(response[0])
        if not given:
            return False
        for accepted in correct:
            acc = normalize(accepted)
            if not acc:
                continue
            if given == acc or re.search(rf"\b{re.escape(acc)}\b", given):
                return True
        return False
    try:
        return sorted({int(i) for i in response}) == sorted({int(i) for i in correct})
    except (TypeError, ValueError):
        return False


def score_out_of_10(n_correct: int, n_total: int) -> int:
    return round(10 * n_correct / n_total) if n_total else 0
