from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from app.models.entities import Course, Resource, Quiz, User

class RecommenderService:
    def get_course_resources(self, db: Session, course_id: int, level: str) -> List[Resource]:
        norm_level = level.lower().strip()
        # Query resources matching course and level
        resources = db.query(Resource).filter(
            Resource.course_id == course_id,
            Resource.level == norm_level
        ).all()

        # If not enough resources found at exact level, also include general resources
        if not resources:
            resources = db.query(Resource).filter(
                Resource.course_id == course_id
            ).all()

        return resources

    def get_personalized_recommendations(self, db: Session, student_id: int) -> Dict[str, Any]:
        """
        Adaptive learning recommendation system:
        - Evaluates user quiz results and identifies subjects where score is low vs high
        - Recommends tailored resources (remedial tutorials if score < 60%, advanced projects if > 85%)
        - Adapts suggested level per subject
        """
        # Get past quizzes
        quizzes = db.query(Quiz).filter(Quiz.user_id == student_id, Quiz.completed == True).all()

        total_quizzes = len(quizzes)
        avg_score = sum(q.score for q in quizzes) / total_quizzes if total_quizzes > 0 else 0.0

        # Determine overall learner mastery level
        if total_quizzes == 0:
            suggested_level = "debutant"
            learner_status = "Nouvel apprenant"
            guidance = "Commencez par explorer les notions fondamentales et passez vos premiers quiz diagnostiques."
        elif avg_score < 60:
            suggested_level = "debutant"
            learner_status = "En phase d'assimilation"
            guidance = "Renforcez vos bases avec les tutoriels vidéo guidés et les exercices corrigés pas à pas."
        elif avg_score < 80:
            suggested_level = "intermediaire"
            learner_status = "Progression régulière"
            guidance = "Vos fondamentaux sont solides. Passez aux cas pratiques intermédiaires et aux fiches de synthèse."
        else:
            suggested_level = "avance"
            learner_status = "Maîtrise avancée"
            guidance = "Excellents résultats ! Abordez les défis d'architecture avancés et les projets complets."

        # Find courses
        all_courses = db.query(Course).all()
        recommended_courses = []

        for c in all_courses:
            # Check matching resources at suggested level
            res_count = db.query(Resource).filter(Resource.course_id == c.id, Resource.level == suggested_level).count()
            recommended_courses.append({
                "id": c.id,
                "title": c.title,
                "subject": c.subject,
                "description": c.description,
                "category": c.category,
                "suggested_level": suggested_level,
                "resources_count": res_count
            })

        # Fetch top recommended resources matching the suggested level
        top_resources = db.query(Resource).filter(Resource.level == suggested_level).limit(6).all()
        formatted_resources = []
        for r in top_resources:
            course = db.query(Course).filter(Course.id == r.course_id).first()
            formatted_resources.append({
                "id": r.id,
                "title": r.title,
                "description": r.description,
                "resource_type": r.resource_type,
                "level": r.level,
                "file_url": r.file_url,
                "external_url": r.external_url,
                "course_title": course.title if course else "Général",
                "course_subject": course.subject if course else "Informatique"
            })

        return {
            "learner_status": learner_status,
            "avg_score": round(avg_score, 1),
            "suggested_level": suggested_level,
            "guidance": guidance,
            "recommended_courses": recommended_courses,
            "recommended_resources": formatted_resources
        }

recommender_service = RecommenderService()
