"""Envoi des documents au service IA pour indexation RAG (tâche de fond)."""
import logging
import threading

import requests
from django.conf import settings

from .models import Document

log = logging.getLogger(__name__)
HEADERS = lambda: {"X-Internal-Token": settings.INTERNAL_TOKEN}  # noqa: E731


def _run(document_id):
    try:
        doc = Document.objects.get(pk=document_id)
        with doc.file.open("rb") as fh:
            resp = requests.post(
                f"{settings.AI_URL}/api/ai/internal/index",
                headers=HEADERS(),
                data={"document_id": doc.pk, "course_id": doc.course_id,
                      "chapter_id": doc.chapter_id or "", "filename": doc.original_name},
                files={"file": (doc.original_name, fh)}, timeout=600,
            )
        resp.raise_for_status()
        Document.objects.filter(pk=document_id).update(
            index_status=Document.IndexStatus.INDEXED, chunk_count=resp.json().get("chunks", 0))
    except Exception:
        log.exception("Indexation du document %s impossible", document_id)
        Document.objects.filter(pk=document_id).update(index_status=Document.IndexStatus.FAILED)


def schedule_index(document_id):
    threading.Thread(target=_run, args=(document_id,), daemon=True).start()


def purge_course(course_id):
    try:
        requests.delete(f"{settings.AI_URL}/api/ai/internal/courses/{course_id}", headers=HEADERS(), timeout=30)
    except requests.RequestException:
        log.warning("Purge IA du cours %s impossible", course_id)


def purge_document(course_id, document_id):
    try:
        requests.delete(f"{settings.AI_URL}/api/ai/internal/documents/{course_id}/{document_id}",
                        headers=HEADERS(), timeout=30)
    except requests.RequestException:
        log.warning("Purge IA du document %s impossible", document_id)
