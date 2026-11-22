import json
import os
import shutil
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.entities import Quiz, Summary, FlashcardSet, ActivityLog, User
from app.schemas.ai import (
    QuizOut, QuizSubmission, SummaryOut, FlashcardSetOut, RAGChatRequest, RAGChatResponse
)
from app.services.auth import get_current_user
from app.services.rag_service import rag_service
from app.services.quiz_service import quiz_service
from app.services.summary_service import summary_service
from app.services.flashcard_service import flashcard_service
from app.services.ollama_service import ollama_service
from app.config import settings

router = APIRouter(prefix="/api/ai", tags=["Intelligence Artificielle"])

# Helper to extract document text from uploaded file or form text
def extract_input_text(file: Optional[UploadFile], text_input: Optional[str]) -> tuple[str, str]:
    doc_text = ""
    doc_name = "Document d'apprentissage"

    if file and file.filename:
        doc_name = file.filename
        file_bytes = file.file.read()
        doc_text = rag_service.extract_text_from_file(file_bytes, file.filename)
    elif text_input and len(text_input.strip()) > 0:
        doc_text = text_input.strip()
        doc_name = "Texte saisi manuellement"

    if not doc_text or len(doc_text.strip()) < 15:
        raise HTTPException(
            status_code=400,
            detail="Le document fourni est vide ou illisible. Veuillez fournir un document PDF, Word ou du texte valide."
        )

    return doc_text, doc_name


# 1. QUIZ GENERATION & EVALUATION
@router.post("/quiz/generate", response_model=QuizOut)
def generate_quiz(
    file: Optional[UploadFile] = File(None),
    text_content: Optional[str] = Form(None),
    quiz_type: str = Form("qcm"),  # qcm, vrai_faux, redactionnel
    num_questions: int = Form(5),
    course_id: Optional[int] = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    doc_text, doc_name = extract_input_text(file, text_content)
    num_q = max(1, min(15, num_questions))

    questions = quiz_service.generate_quiz(
        document_text=doc_text,
        quiz_type=quiz_type.lower(),
        num_questions=num_q,
        doc_name=doc_name
    )

    quiz = Quiz(
        user_id=current_user.id,
        course_id=course_id,
        title=f"Quiz {quiz_type.upper()} – {doc_name}",
        doc_name=doc_name,
        quiz_type=quiz_type.lower(),
        num_questions=len(questions),
        score=0.0,
        total_points=len(questions),
        earned_points=0,
        questions_json=json.dumps(questions, ensure_ascii=False),
        answers_json=json.dumps([]),
        completed=False
    )
    db.add(quiz)
    db.commit()
    db.refresh(quiz)

    # Activity log
    log = ActivityLog(
        user_id=current_user.id,
        activity_type="quiz",
        title=f"Génération d'un quiz ({quiz_type.upper()}) sur {doc_name}"
    )
    db.add(log)
    db.commit()

    return {
        "id": quiz.id,
        "title": quiz.title,
        "doc_name": quiz.doc_name,
        "quiz_type": quiz.quiz_type,
        "num_questions": quiz.num_questions,
        "score": quiz.score,
        "total_points": quiz.total_points,
        "earned_points": quiz.earned_points,
        "questions": questions,
        "answers_data": [],
        "completed": quiz.completed,
        "created_at": quiz.created_at
    }


@router.post("/quiz/{quiz_id}/submit")
def submit_quiz_answers(
    quiz_id: int,
    submission: QuizSubmission,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id, Quiz.user_id == current_user.id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz introuvable.")

    questions = json.loads(quiz.questions_json)
    eval_result = quiz_service.evaluate_quiz(
        questions=questions,
        user_answers=[a.dict() for a in submission.answers]
    )

    quiz.score = eval_result["score"]
    quiz.earned_points = eval_result["earned_points"]
    quiz.total_points = eval_result["total_questions"]
    quiz.answers_json = json.dumps(eval_result["evaluated_details"], ensure_ascii=False)
    quiz.completed = True

    db.commit()
    db.refresh(quiz)

    # Activity log
    log = ActivityLog(
        user_id=current_user.id,
        activity_type="quiz",
        title=f"Réalisation de quiz : {quiz.title} (Score: {quiz.score}%)"
    )
    db.add(log)
    db.commit()

    return {
        "quiz_id": quiz.id,
        "score": quiz.score,
        "earned_points": quiz.earned_points,
        "total_points": quiz.total_points,
        "completed": True,
        "evaluated_details": eval_result["evaluated_details"]
    }


@router.get("/quiz/{quiz_id}", response_model=QuizOut)
def get_quiz(quiz_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz introuvable.")
    if current_user.role != "admin" and quiz.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Accès refusé.")

    questions = json.loads(quiz.questions_json) if quiz.questions_json else []
    answers = json.loads(quiz.answers_json) if quiz.answers_json else []

    return {
        "id": quiz.id,
        "title": quiz.title,
        "doc_name": quiz.doc_name,
        "quiz_type": quiz.quiz_type,
        "num_questions": quiz.num_questions,
        "score": quiz.score,
        "total_points": quiz.total_points,
        "earned_points": quiz.earned_points,
        "questions": questions,
        "answers_data": answers,
        "completed": quiz.completed,
        "created_at": quiz.created_at
    }


# 2. SUMMARY GENERATION
@router.post("/summary/generate", response_model=SummaryOut)
def generate_summary(
    file: Optional[UploadFile] = File(None),
    text_content: Optional[str] = Form(None),
    target_pages: int = Form(1),
    course_id: Optional[int] = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    doc_text, doc_name = extract_input_text(file, text_content)
    pages = max(1, min(10, target_pages))

    content = summary_service.generate_summary(
        document_text=doc_text,
        target_pages=pages,
        doc_name=doc_name
    )

    summary = Summary(
        user_id=current_user.id,
        course_id=course_id,
        title=f"Résumé ({pages} page{'s' if pages > 1 else ''}) – {doc_name}",
        doc_name=doc_name,
        target_pages=pages,
        content=content
    )
    db.add(summary)
    db.commit()
    db.refresh(summary)

    # Activity log
    log = ActivityLog(
        user_id=current_user.id,
        activity_type="summary",
        title=f"Génération de résumé : {summary.title}"
    )
    db.add(log)
    db.commit()

    return summary


@router.get("/summary/{summary_id}", response_model=SummaryOut)
def get_summary(summary_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    summary = db.query(Summary).filter(Summary.id == summary_id).first()
    if not summary:
        raise HTTPException(status_code=404, detail="Résumé introuvable.")
    if current_user.role != "admin" and summary.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Accès refusé.")
    return summary


# 3. FLASHCARDS GENERATION
@router.post("/flashcards/generate", response_model=FlashcardSetOut)
def generate_flashcards(
    file: Optional[UploadFile] = File(None),
    text_content: Optional[str] = Form(None),
    cards_count: int = Form(6),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    doc_text, doc_name = extract_input_text(file, text_content)
    n_cards = max(2, min(20, cards_count))

    cards = flashcard_service.generate_flashcards(
        document_text=doc_text,
        num_cards=n_cards,
        doc_name=doc_name
    )

    flashcard_set = FlashcardSet(
        user_id=current_user.id,
        title=f"Fiches de révision – {doc_name}",
        doc_name=doc_name,
        cards_count=len(cards),
        cards_json=json.dumps(cards, ensure_ascii=False)
    )
    db.add(flashcard_set)
    db.commit()
    db.refresh(flashcard_set)

    # Activity log
    log = ActivityLog(
        user_id=current_user.id,
        activity_type="flashcard",
        title=f"Création de {len(cards)} fiches de révision pour {doc_name}"
    )
    db.add(log)
    db.commit()

    return {
        "id": flashcard_set.id,
        "title": flashcard_set.title,
        "doc_name": flashcard_set.doc_name,
        "cards_count": flashcard_set.cards_count,
        "cards": cards,
        "created_at": flashcard_set.created_at
    }


@router.get("/flashcards/{set_id}", response_model=FlashcardSetOut)
def get_flashcards(set_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    fs = db.query(FlashcardSet).filter(FlashcardSet.id == set_id).first()
    if not fs:
        raise HTTPException(status_code=404, detail="Jeu de fiches introuvable.")
    if current_user.role != "admin" and fs.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Accès refusé.")
    cards = json.loads(fs.cards_json) if fs.cards_json else []
    return {
        "id": fs.id,
        "title": fs.title,
        "doc_name": fs.doc_name,
        "cards_count": fs.cards_count,
        "cards": cards,
        "created_at": fs.created_at
    }


# 4. RAG DOCUMENT CONVERSATIONAL CHAT
@router.post("/rag/chat", response_model=RAGChatResponse)
def rag_chat(
    req: RAGChatRequest,
    current_user: User = Depends(get_current_user)
):
    query = req.message.strip()
    context_text = req.doc_context or ""

    if not query:
        raise HTTPException(status_code=400, detail="Veuillez saisir une question.")
    if len(query) > 4000:
        raise HTTPException(status_code=400, detail="La question ne peut pas dépasser 4 000 caractères.")
    if len(context_text.strip()) < 15:
        raise HTTPException(status_code=400, detail="Ajoutez un document ou un extrait de cours avant de poser une question.")
    if len(context_text) > 200_000:
        raise HTTPException(status_code=413, detail="Le document dépasse la taille maximale de 200 000 caractères pour le chat.")
    
    chunks = rag_service.chunk_text(context_text) if context_text else []
    relevant_chunks = rag_service.retrieve_relevant_chunks(query, chunks, top_k=3) if chunks else []
    
    if not relevant_chunks:
        raise HTTPException(status_code=422, detail="Aucun passage pertinent n'a été trouvé dans le document.")
    combined_context = "\n---\n".join(relevant_chunks)

    prompt = f"""Tu es le tuteur intelligent LearnTAE. Réponds précisément à la question de l'apprenant en t'appuyant rigoureusement sur le contexte extrait du document ci-dessous.

CONTEXTE DOCUMENTAIRE :
\"\"\"
{combined_context}
\"\"\"

QUESTION DE L'APPRENANT :
{query}

Consignes :
- Sois pédagogique, clair, structuré et bienveillant.
- Si la réponse se trouve dans le document, cite les passages ou principes pertinents.
- Réponds en français soigné.
"""
    system = "Tu es un tuteur pédagogique universitaire bienveillant et rigoureux."

    try:
        reply = ollama_service.generate(prompt=prompt, system=system, temperature=0.3)
        return {"reply": reply, "relevant_chunks": relevant_chunks}
    except Exception as e:
        raise HTTPException(
            status_code=503,
            detail="Le service Ollama est indisponible. Vérifiez qu'il est démarré et que le modèle configuré est installé, puis réessayez."
        ) from e
