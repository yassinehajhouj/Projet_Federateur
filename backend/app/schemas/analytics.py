from typing import List, Dict, Any, Optional
from pydantic import BaseModel
from datetime import datetime

class StudentDashboardStats(BaseModel):
    courses_followed_count: int
    quizzes_taken_count: int
    summaries_generated_count: int
    flashcards_generated_count: int
    average_quiz_score: float
    recent_quizzes: List[Dict[str, Any]]
    score_evolution: List[Dict[str, Any]]
    strengths: List[str]
    weaknesses: List[str]
    personalized_study_plan: Dict[str, Any]

class TeacherTrackingStats(BaseModel):
    total_students: int
    total_courses: int
    total_resources: int
    average_student_score: float
    enrolled_students: List[Dict[str, Any]]
    course_performance: List[Dict[str, Any]]
    identified_difficulties: List[Dict[str, Any]]

class AdminOverviewStats(BaseModel):
    total_users: int
    students_count: int
    teachers_count: int
    admins_count: int
    total_courses: int
    total_resources: int
    total_quizzes_generated: int
    total_summaries_generated: int
    total_flashcards_generated: int
    recent_activities: List[Dict[str, Any]]
    users_by_role: Dict[str, int]
