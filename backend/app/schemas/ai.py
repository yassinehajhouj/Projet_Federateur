from typing import Optional, List, Any, Dict
from pydantic import BaseModel
from datetime import datetime

class QuizQuestionItem(BaseModel):
    id: int
    question: str
    type: str  # qcm, vrai_faux, redactionnel
    options: Optional[List[str]] = None
    correct_answer: str
    explanation: Optional[str] = None
    hint: Optional[str] = None

class QuizSubmissionAnswer(BaseModel):
    question_id: int
    user_answer: str

class QuizSubmission(BaseModel):
    quiz_id: int
    answers: List[QuizSubmissionAnswer]

class QuizOut(BaseModel):
    id: int
    title: str
    doc_name: Optional[str] = None
    quiz_type: str
    num_questions: int
    score: float
    total_points: int
    earned_points: int
    questions: List[Dict[str, Any]]
    answers_data: Optional[List[Dict[str, Any]]] = None
    completed: bool
    created_at: datetime

    class Config:
        from_attributes = True

class SummaryRequest(BaseModel):
    target_pages: int = 1
    custom_instructions: Optional[str] = None

class SummaryOut(BaseModel):
    id: int
    title: str
    doc_name: Optional[str] = None
    target_pages: int
    content: str
    created_at: datetime

    class Config:
        from_attributes = True

class FlashcardItem(BaseModel):
    id: int
    front: str
    back: str
    tag: Optional[str] = "Concept clé"

class FlashcardSetOut(BaseModel):
    id: int
    title: str
    doc_name: Optional[str] = None
    cards_count: int
    cards: List[FlashcardItem]
    created_at: datetime

    class Config:
        from_attributes = True

class RAGChatRequest(BaseModel):
    message: str
    doc_context: Optional[str] = None
    history: Optional[List[Dict[str, str]]] = []

class RAGChatResponse(BaseModel):
    reply: str
    relevant_chunks: Optional[List[str]] = []
