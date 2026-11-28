"""Logique de progression et de déblocage (règles pédagogiques du parcours adaptatif)."""
import re

from django.db import transaction
from django.utils import timezone

from .models import Certificate, ChapterProgress, Enrollment, LevelRef

PASS_SCORE = 7


def ensure_progress(enrollment):
    """Crée les lignes de progression manquantes (chapitres ajoutés après l'inscription)."""
    chapters = list(enrollment.course.chapters.order_by("order"))
    existing = {p.chapter_id: p for p in enrollment.progress.all()}
    prev_passed = True
    for ch in chapters:
        row = existing.get(ch.id)
        if row is None:
            row = ChapterProgress.objects.create(
                enrollment=enrollment, chapter=ch,
                status=ChapterProgress.Status.UNLOCKED if prev_passed else ChapterProgress.Status.LOCKED,
            )
            existing[ch.id] = row
        prev_passed = row.advanced_passed
    return [existing[c.id] for c in chapters]


@transaction.atomic
def enroll(user_id, course):
    enrollment, _ = Enrollment.objects.get_or_create(user_id=user_id, course=course)
    ensure_progress(enrollment)
    return enrollment


def progress_percent(enrollment):
    rows = ensure_progress(enrollment)
    if not rows:
        return 0
    return round(100 * sum(1 for r in rows if r.advanced_passed) / len(rows))


def final_score(enrollment):
    scores = [r.best_score for r in enrollment.progress.all() if r.best_score is not None]
    return round(sum(scores) / len(scores), 2) if scores else 0


def issue_certificate(enrollment):
    cert, _ = Certificate.objects.get_or_create(
        enrollment=enrollment, defaults={"final_score": final_score(enrollment)}
    )
    return cert


@transaction.atomic
def apply_quiz_result(user_id, chapter, kind, score, duration_seconds=0):
    """Met à jour la progression après une tentative.

    - STANDARD / REMEDIAL >= 7 : chapitre VALIDÉ (le quiz avancé reste à passer).
    - ADVANCED >= 7            : chapitre suivant débloqué ; dernier chapitre => cours terminé + certificat.
    """
    enrollment = Enrollment.objects.select_for_update().filter(user_id=user_id, course=chapter.course).first()
    if enrollment is None:
        return None
    ensure_progress(enrollment)
    row = ChapterProgress.objects.select_for_update().get(enrollment=enrollment, chapter=chapter)
    if row.status == ChapterProgress.Status.LOCKED:
        return None
    now = timezone.now()
    row.attempts += 1
    row.last_score = score
    row.time_spent_seconds += max(0, int(duration_seconds or 0))
    if kind == "ADVANCED":
        if score >= PASS_SCORE:
            row.advanced_passed = True
            if row.status != ChapterProgress.Status.VALIDATED:
                row.status, row.validated_at = ChapterProgress.Status.VALIDATED, now
    else:
        row.best_score = max(row.best_score or 0, score)
        if score >= PASS_SCORE and row.status != ChapterProgress.Status.VALIDATED:
            row.status, row.validated_at = ChapterProgress.Status.VALIDATED, now
    row.save()

    unlocked_next = False
    if row.advanced_passed:
        nxt = enrollment.course.chapters.filter(order__gt=chapter.order).order_by("order").first()
        if nxt:
            unlocked_next = bool(ChapterProgress.objects.filter(
                enrollment=enrollment, chapter=nxt, status=ChapterProgress.Status.LOCKED
            ).update(status=ChapterProgress.Status.UNLOCKED)) or True
    enrollment.last_activity_at = now
    certificate = None
    if all(r.advanced_passed for r in ensure_progress(enrollment)) and enrollment.completed_at is None:
        enrollment.completed_at = now
        certificate = issue_certificate(enrollment)
    enrollment.save()
    return {
        "chapter_status": row.status,
        "advanced_passed": row.advanced_passed,
        "next_unlocked": unlocked_next,
        "course_completed": enrollment.completed_at is not None,
        "certificate_code": str(certificate.code) if certificate else None,
    }


def _first_sentence(text: str, limit: int = 180) -> str:
    text = re.sub(r"\s+", " ", (text or "").strip())
    m = re.match(r"(.+?[.!?])(\s|$)", text)
    return (m.group(1) if m else text)[:limit].strip()


def build_summary(course) -> str:
    """Résumé automatique d'un cours, construit à partir de sa description, ses objectifs et ses chapitres."""
    parts = [course.description.strip()]
    if course.objectives.strip():
        parts.append("Objectifs :\n" + course.objectives.strip())
    chapters = list(course.chapters.all())
    if chapters:
        desc = re.sub(r"\s+", " ", course.description).strip()
        lines = []
        for ch in chapters:
            line = f"- Chapitre {ch.order} : {ch.title}"
            sentence = _first_sentence(ch.content)
            if sentence and sentence not in desc:
                line += f" — {sentence}"
            lines.append(line)
        parts.append("Points clés du programme :\n" + "\n".join(lines))
    level = LevelRef.objects.filter(code=course.level).values_list("label", flat=True).first() or course.level
    meta = f"Niveau : {level}"
    if course.duration_minutes:
        meta += f" · Durée estimée : {course.duration_minutes} min"
    parts.append(meta + f" · {len(chapters)} chapitre(s)")
    return "\n\n".join(p for p in parts if p)
