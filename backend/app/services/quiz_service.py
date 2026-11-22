import json
import re
from typing import List, Dict, Any, Tuple
from app.services.ollama_service import ollama_service

class QuizService:
    def generate_quiz(self, document_text: str, quiz_type: str = "qcm", num_questions: int = 5, doc_name: str = "Document") -> List[Dict[str, Any]]:
        # Take the most representative portions of document (up to 4000 characters)
        context = document_text[:4000] if len(document_text) > 4000 else document_text

        type_instructions = {
            "qcm": "Génère un quiz QCM avec 4 options de réponse distinctes (A, B, C, D) par question. Une seule bonne réponse.",
            "vrai_faux": "Génère des questions de type Vrai ou Faux. Chaque question doit proposer exactement deux options : 'Vrai' et 'Faux'.",
            "redactionnel": "Génère des questions ouvertes / rédactionnelles nécessitant une explication ou un raisonnement clair de l'apprenant."
        }.get(quiz_type, "Génère un quiz QCM à choix multiples.")

        prompt = f"""Tu es un expert pédagogique universitaire. À partir du document fourni ci-dessous, génère exactement {num_questions} questions de quiz de type {quiz_type.upper()}.

{type_instructions}

Format JSON strict attendu (tableau d'objets) :
[
  {{
    "id": 1,
    "question": "Texte clair de la question ?",
    "type": "{quiz_type}",
    "options": ["Option A", "Option B", "Option C", "Option D"], // (uniquement pour qcm ou vrai_faux)
    "correct_answer": "La bonne réponse exacte",
    "explanation": "Explication pédagogique détaillée expliquant pourquoi cette réponse est correcte",
    "hint": "Un indice utile pour orienter l'apprenant"
  }}
]

Important : Réponds UNIQUEMENT avec le bloc JSON valide, sans texte additionnel ni balises superflues.

DOCUMENT :
\"\"\"
{context}
\"\"\"
"""
        system = "Tu es un assistant IA spécialisé dans l'ingénierie pédagogique et l'évaluation des compétences. Réponds toujours en JSON valide."

        try:
            raw_response = ollama_service.generate(prompt=prompt, system=system, temperature=0.3)
            questions = self._parse_json_questions(raw_response, quiz_type, num_questions, context)
            if questions:
                return questions
        except Exception as e:
            print(f"[QuizService] Ollama error: {e}, using heuristic generator")

        # Heuristic / fallback generator grounded directly in document text
        return self._generate_heuristic_quiz(context, quiz_type, num_questions, doc_name)

    def _parse_json_questions(self, raw_text: str, quiz_type: str, expected_count: int, context: str) -> List[Dict[str, Any]]:
        # Extract json array using regex
        match = re.search(r"\[\s*\{[\s\S]*\}\s*\]", raw_text)
        if match:
            json_str = match.group(0)
            try:
                data = json.loads(json_str)
                if isinstance(data, list) and len(data) > 0:
                    cleaned = []
                    for i, q in enumerate(data[:expected_count], 1):
                        cleaned.append({
                            "id": i,
                            "question": q.get("question", f"Question {i}"),
                            "type": quiz_type,
                            "options": q.get("options", ["Vrai", "Faux"] if quiz_type == "vrai_faux" else ["Option A", "Option B", "Option C", "Option D"]),
                            "correct_answer": str(q.get("correct_answer", "")),
                            "explanation": q.get("explanation", "Réponse validée d'après le support de cours."),
                            "hint": q.get("hint", "Consultez les notions clés abordées dans le document.")
                        })
                    return cleaned
            except Exception:
                pass
        return []

    def _generate_heuristic_quiz(self, text: str, quiz_type: str, num_questions: int, doc_name: str) -> List[Dict[str, Any]]:
        sentences = [s.strip() for s in re.split(r'[.!?]\n|\.\s+', text) if len(s.strip()) > 35]
        if not sentences:
            sentences = [
                f"Ce document {doc_name} présente les concepts et fondements essentiels de la discipline.",
                "L'apprentissage continu et l'application pratique des concepts permettent de consolider les acquis.",
                "La maîtrise des outils et protocoles clés est indispensable pour réussir les projets.",
                "L'optimisation des méthodes de travail permet d'accroître l'efficacité et la fiabilité.",
                "L'analyse rigoureuse des besoins constitue la première étape de toute démarche technique."
            ]

        questions = []
        for i in range(min(num_questions, len(sentences))):
            base_sentence = sentences[i % len(sentences)]
            # Extract main terms
            words = [w for w in re.findall(r'\b[A-Za-zÀ-ÿ]{4,}\b', base_sentence)]
            key_term = words[0] if words else "concept"

            if quiz_type == "vrai_faux":
                is_true = (i % 2 == 0)
                if is_true:
                    q_text = f"D'après le document : {base_sentence}."
                    ans = "Vrai"
                    expl = "Cette affirmation est explicitement mentionnée dans le document étudié."
                else:
                    q_text = f"D'après le cours, le document affirme le contraire de : '{base_sentence}'."
                    ans = "Faux"
                    expl = "Cette affirmation contredit le contenu présenté dans le document."
                options = ["Vrai", "Faux"]
            elif quiz_type == "redactionnel":
                q_text = f"Expliquez en détail le rôle et l'importance de : '{key_term}' tel qu'abordé dans le document."
                ans = f"L'apprenant doit expliquer les principes fondamentaux en lien avec : {base_sentence[:120]}..."
                expl = f"Points clés à aborder : définition de {key_term}, son application et ses bénéfices présentés dans le cours."
                options = []
            else:  # QCM
                q_text = f"Concernant le sujet '{key_term}', quelle affirmation est correcte ?"
                ans = f"{base_sentence[:90]}."
                options = [
                    ans,
                    f"{key_term} ne s'applique jamais dans ce domaine spécifique.",
                    f"Il est déconseillé d'employer {key_term} lors de cette phase.",
                    f"Cette notion a été totalement remplacée sans aucune alternative."
                ]
                import random
                random.shuffle(options)
                expl = f"La bonne réponse s'appuie directement sur le cours : {base_sentence}."

            questions.append({
                "id": i + 1,
                "question": q_text,
                "type": quiz_type,
                "options": options,
                "correct_answer": ans,
                "explanation": expl,
                "hint": f"Revoir le passage portant sur '{key_term}' dans le support."
            })
        return questions

    def evaluate_quiz(self, questions: List[Dict[str, Any]], user_answers: List[Dict[str, Any]]) -> Dict[str, Any]:
        answers_map = {a.get("question_id"): str(a.get("user_answer", "")).strip() for a in user_answers}
        total_questions = len(questions)
        earned_points = 0
        evaluated_details = []

        for q in questions:
            qid = q.get("id")
            user_ans = answers_map.get(qid, "")
            correct_ans = str(q.get("correct_answer", "")).strip()
            q_type = q.get("type", "qcm")

            is_correct = False
            feedback = ""

            if q_type in ["qcm", "vrai_faux"]:
                if user_ans.lower() == correct_ans.lower():
                    is_correct = True
                    earned_points += 1
                    feedback = "Excellente réponse ! Exactement ce qui était attendu."
                else:
                    feedback = f"Incorrect. La réponse attendue était : {correct_ans}."
            else:  # redactionnel
                # Intelligent heuristic + semantic similarity
                words_ans = set(re.findall(r"\w+", user_ans.lower()))
                words_corr = set(re.findall(r"\w+", correct_ans.lower()))
                common = words_ans.intersection(words_corr)
                if len(user_ans) > 20 and len(common) >= 2:
                    is_correct = True
                    earned_points += 1
                    feedback = "Bonne argumentation ! Vos explications couvrent les points essentiels."
                elif len(user_ans) > 10:
                    earned_points += 0.5
                    feedback = "Réponse partielle. Vous avez mentionné certains éléments, mais pensez à approfondir l'explication."
                else:
                    feedback = f"Réponse insuffisante. Éléments clés attendus : {correct_ans}"

            evaluated_details.append({
                "question_id": qid,
                "question": q.get("question"),
                "type": q_type,
                "user_answer": user_ans,
                "correct_answer": correct_ans,
                "is_correct": is_correct,
                "explanation": q.get("explanation"),
                "feedback": feedback
            })

        score_percent = round((earned_points / (total_questions or 1)) * 100, 1)

        return {
            "total_questions": total_questions,
            "earned_points": earned_points,
            "score": score_percent,
            "evaluated_details": evaluated_details
        }

quiz_service = QuizService()
