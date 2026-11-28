import logging

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from . import generation
from .clients import LearningClient, Timer, ensure_course_access, get_learning, get_store, material_chunks
from .config import settings
from .extract import chunk_pages, extract_pages
from .llm import LLM, get_llm
from .security import CurrentUser, current_user, require_internal, require_roles
from .local_backends import LocalVectorStore as VectorStore, SqliteStore as Store
from .vectorstore import get_vectors

log = logging.getLogger("ai")
app = FastAPI(title="LearnIT AI service", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"], allow_methods=["*"], allow_headers=["*"])

MAX_FILE_BYTES = 20 * 1024 * 1024


@app.get("/health")
def health():
    return {"service": "ai", "status": "ok", "llm": settings.llm_provider}


# ======================= Indexation RAG (interne) =======================
@app.post("/api/ai/internal/index", dependencies=[Depends(require_internal)])
def index_document(
    file: UploadFile = File(...), document_id: int = Form(...), course_id: int = Form(...),
    chapter_id: str = Form(""), filename: str = Form(...), vectors: VectorStore = Depends(get_vectors),
):
    data = file.file.read(MAX_FILE_BYTES + 1)
    if len(data) > MAX_FILE_BYTES:
        raise HTTPException(413, "Fichier trop volumineux.")
    try:
        pages = extract_pages(filename, data)
    except ValueError as exc:
        raise HTTPException(415, str(exc))
    except Exception as exc:
        raise HTTPException(422, f"Extraction impossible : {exc.__class__.__name__}")
    chunks = chunk_pages(pages)
    if not chunks:
        raise HTTPException(422, "Aucun texte exploitable dans ce document (PDF scanné ?).")
    n = vectors.add_document(course_id, document_id, int(chapter_id) if chapter_id.isdigit() else None, filename, chunks)
    return {"document_id": document_id, "chunks": n}


@app.delete("/api/ai/internal/courses/{course_id}", dependencies=[Depends(require_internal)])
def purge_course(course_id: int, vectors: VectorStore = Depends(get_vectors)):
    vectors.delete_course(course_id)
    return {"deleted": course_id}


@app.delete("/api/ai/internal/documents/{course_id}/{document_id}", dependencies=[Depends(require_internal)])
def purge_document(course_id: int, document_id: int, vectors: VectorStore = Depends(get_vectors)):
    vectors.delete_document(course_id, document_id)
    return {"deleted": document_id}


# ======================= Assistant IA par cours =======================
class ChatIn(BaseModel):
    course_id: int
    message: str = Field(default="", max_length=4000)
    action: str = "chat"
    conversation_id: str | None = None


@app.post("/api/ai/chat")
def chat(body: ChatIn, user: CurrentUser = Depends(current_user), learning: LearningClient = Depends(get_learning),
         vectors: VectorStore = Depends(get_vectors), llm: LLM = Depends(get_llm), store: Store = Depends(get_store)):
    if body.action not in generation.ACTION_INSTRUCTIONS:
        raise HTTPException(400, "Action inconnue.")
    if body.action in ("chat", "explain", "examples") and not body.message.strip():
        raise HTTPException(400, "Message requis.")
    ensure_course_access(learning, user, body.course_id)
    history: list[tuple[str, str]] = []
    if body.conversation_id:
        conv = store.get_conversation(user.id, body.conversation_id)
        if not conv or conv["course_id"] != body.course_id:
            raise HTTPException(404, "Conversation introuvable.")
        history = [("human" if m["role"] == "user" else "ai", m["content"]) for m in conv["messages"][-6:]]
    query = body.message or "résumé des points clés du cours"
    # Le RAG n'interroge QUE la collection de ce cours.
    chunks = vectors.course_sample(body.course_id, 20) if body.action == "summary" else vectors.query(body.course_id, query, k=5)
    if not chunks:
        chunks = material_chunks(learning, body.course_id)
    with Timer() as t:
        text = generation.answer(llm, body.action, body.message, chunks, history)
    sources = generation.sources_of(chunks)
    from datetime import datetime, timezone

    now = datetime.now(timezone.utc)
    cid = store.append(user.id, body.course_id, body.conversation_id,
                       {"role": "user", "content": body.message or f"[{body.action}]", "ts": now},
                       {"role": "assistant", "content": text, "sources": sources, "ts": now})
    store.log_event(type="chat", user_id=user.id, course_id=body.course_id, action=body.action,
                    latency_ms=t.ms, model=settings.llm_model, sources=len(sources))
    return {"conversation_id": cid, "answer": text, "sources": sources}


@app.get("/api/ai/conversations")
def list_conversations(course_id: int | None = None, user: CurrentUser = Depends(current_user), store: Store = Depends(get_store)):
    return [{"id": c["_id"], "course_id": c["course_id"], "title": c["title"], "updated_at": c["updated_at"]}
            for c in store.list_conversations(user.id, course_id)]


@app.get("/api/ai/conversations/{conv_id}")
def get_conversation(conv_id: str, user: CurrentUser = Depends(current_user), store: Store = Depends(get_store)):
    conv = store.get_conversation(user.id, conv_id)
    if not conv:
        raise HTTPException(404, "Conversation introuvable.")
    return {"id": conv["_id"], "course_id": conv["course_id"], "title": conv["title"], "messages": conv["messages"]}


@app.delete("/api/ai/conversations/{conv_id}", status_code=204)
def delete_conversation(conv_id: str, user: CurrentUser = Depends(current_user), store: Store = Depends(get_store)):
    if not store.delete_conversation(user.id, conv_id):
        raise HTTPException(404, "Conversation introuvable.")


# ======================= Résumé de cours (bouton « Générer un résumé ») =======================
@app.post("/api/ai/courses/{course_id}/summary")
def course_summary(course_id: int, user: CurrentUser = Depends(current_user), learning: LearningClient = Depends(get_learning),
                   vectors: VectorStore = Depends(get_vectors), llm: LLM = Depends(get_llm), store: Store = Depends(get_store)):
    info = learning.access(user.id, course_id)
    if not info.get("exists"):
        raise HTTPException(404, "Cours introuvable.")
    # Résumé accessible aux inscrits, propriétaires et admins ; aperçu public non autorisé.
    ensure_course_access(learning, user, course_id)
    n = vectors.count(course_id)
    key = f"summary:{course_id}:{n}"
    cached = store.get_cache(key)
    if cached:
        return {"summary": cached["text"], "cached": True}
    chunks = vectors.course_sample(course_id, 25) or material_chunks(learning, course_id)
    with Timer() as t:
        text = generation.answer(llm, "summary", "", chunks, [])
    store.set_cache(key, {"text": text})
    store.log_event(type="summary", user_id=user.id, course_id=course_id, latency_ms=t.ms, model=settings.llm_model)
    return {"summary": text, "cached": False, "sources": generation.sources_of(chunks[:5])}


# ======================= Génération pour le service quiz (interne) =======================
def chapter_material(learning: LearningClient, vectors: VectorStore, chapter_id: int) -> tuple[dict, str, list[dict]]:
    ch = learning.chapter(chapter_id)
    chunks = vectors.chapter_chunks(ch["course"]["id"], chapter_id)
    material = (ch.get("content") or "") + "\n\n" + "\n\n".join(c["text"] for c in chunks)
    return ch, material.strip(), chunks


class QuizGenIn(BaseModel):
    chapter_id: int
    kind: str = "STANDARD"
    num_questions: int = Field(default=10, ge=3, le=20)
    weak_concepts: list[str] = []


@app.post("/api/ai/internal/generate/quiz", dependencies=[Depends(require_internal)])
def generate_quiz(body: QuizGenIn, learning: LearningClient = Depends(get_learning), vectors: VectorStore = Depends(get_vectors),
                  llm: LLM = Depends(get_llm), store: Store = Depends(get_store)):
    ch, material, chunks = chapter_material(learning, vectors, body.chapter_id)
    with Timer() as t:
        questions = generation.generate_quiz(llm, ch["title"], material, body.kind, body.num_questions, body.weak_concepts)
    refs = generation.sources_of(chunks[:3])
    for q in questions:
        q["source_refs"] = refs
    store.log_event(type="quiz_generation", course_id=ch["course"]["id"], chapter_id=body.chapter_id,
                    kind=body.kind, latency_ms=t.ms, model=settings.llm_model, questions=len(questions))
    return {"course_id": ch["course"]["id"], "questions": questions}


class RemediationIn(BaseModel):
    chapter_id: int
    band: str
    wrong: list[dict] = []


@app.post("/api/ai/internal/generate/remediation", dependencies=[Depends(require_internal)])
def generate_remediation(body: RemediationIn, learning: LearningClient = Depends(get_learning),
                         vectors: VectorStore = Depends(get_vectors), llm: LLM = Depends(get_llm), store: Store = Depends(get_store)):
    ch, material, _ = chapter_material(learning, vectors, body.chapter_id)
    with Timer() as t:
        out = generation.remediation(llm, ch["title"], material, body.band, body.wrong)
    store.log_event(type="remediation", course_id=ch["course"]["id"], chapter_id=body.chapter_id, band=body.band,
                    latency_ms=t.ms, model=settings.llm_model)
    return out


# ======================= Supervision admin =======================
@app.get("/api/ai/admin/stats")
def ai_stats(_: CurrentUser = Depends(require_roles("ADMIN")), store: Store = Depends(get_store)):
    return store.stats()
