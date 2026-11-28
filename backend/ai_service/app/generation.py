"""Prompts et normalisation des contenus générés (quiz, résumés, exercices, explications)."""
from fastapi import HTTPException

from .llm import LLM, parse_json

SYSTEM_BASE = (
    "Tu es l'assistant pédagogique de la plateforme LearnTEA. Réponds en français, de façon claire et structurée. "
    "Appuie-toi UNIQUEMENT sur le contexte fourni (extraits des supports du cours). "
    "Si l'information n'est pas dans le contexte, dis-le honnêtement au lieu d'inventer."
)

ACTION_INSTRUCTIONS = {
    "chat": "Réponds à la question de l'apprenant.",
    "summary": "Fais un résumé structuré du cours (points clés en liste à puces).",
    "explain": "Explique le concept demandé de façon simple, avec une analogie, en partant des bases.",
    "examples": "Donne 2 à 3 exemples pratiques concrets illustrant la notion demandée.",
    "exercises": "Propose 3 exercices progressifs (énoncé uniquement, puis corrigé détaillé séparé par '--- Corrigé ---').",
    "resources": "Recommande des ressources complémentaires (types de documents, notions à approfondir, mots-clés de recherche) "
                 "en lien avec le contexte ; n'invente ni URL ni titre d'ouvrage précis.",
}


def build_context(chunks: list[dict]) -> str:
    return "\n\n".join(f"[Source {i+1} — {c.get('filename', 'chapitre')}, p.{c.get('page', '?')}]\n{c['text']}"
                       for i, c in enumerate(chunks))


def sources_of(chunks: list[dict]) -> list[dict]:
    return [{"document_id": c.get("document_id"), "filename": c.get("filename"), "page": c.get("page"),
             "chunk_id": c.get("id"), "snippet": c["text"][:200]} for c in chunks]


def answer(llm: LLM, action: str, message: str, chunks: list[dict], history: list[tuple[str, str]]) -> str:
    if not chunks:
        return ("Je n'ai trouvé aucun document indexé pour ce cours. "
                "L'enseignant doit d'abord importer des supports pédagogiques.")
    user = (f"Contexte :\n{build_context(chunks)}\n\nConsigne : {ACTION_INSTRUCTIONS.get(action, ACTION_INSTRUCTIONS['chat'])}\n"
            f"Demande de l'apprenant : {message or '(aucune précision)'}")
    return llm.complete(SYSTEM_BASE, user, history).strip()


# ---------------- Quiz ----------------
KIND_GUIDE = {
    "STANDARD": "Niveau adapté au chapitre : compréhension des notions principales.",
    "ADVANCED": "Niveau DIFFICILE : questions d'application, de comparaison et de cas pratiques, pièges classiques.",
    "REMEDIAL": "Niveau FACILE à moyen : questions simples et progressives centrées sur les notions mal maîtrisées.",
}


def quiz_prompt(title: str, material: str, kind: str, n: int, weak_concepts: list[str]) -> str:
    n_single, n_multi = round(n * 0.5), round(n * 0.3)
    n_short = n - n_single - n_multi
    weak = f"\nInsiste sur ces notions mal maîtrisées : {', '.join(weak_concepts)}." if weak_concepts else ""
    return f"""Génère un quiz de {n} questions sur le chapitre « {title} », UNIQUEMENT à partir du contenu ci-dessous.
{KIND_GUIDE.get(kind, KIND_GUIDE['STANDARD'])}{weak}
Répartition : {n_single} QCM à choix unique (type "SINGLE"), {n_multi} QCM à choix multiples (type "MULTIPLE", 2 à 3 bonnes réponses), {n_short} questions à réponse courte (type "SHORT").
Réponds avec UN SEUL objet JSON, sans texte autour, de la forme :
{{"questions": [
 {{"type": "SINGLE", "text": "...", "choices": ["A", "B", "C", "D"], "correct": [1], "explanation": "...", "concept": "notion testée"}},
 {{"type": "MULTIPLE", "text": "...", "choices": ["A", "B", "C", "D"], "correct": [0, 2], "explanation": "...", "concept": "..."}},
 {{"type": "SHORT", "text": "...", "choices": [], "correct": ["réponse attendue", "synonyme accepté"], "explanation": "...", "concept": "..."}}
]}}
"correct" des QCM = indices (à partir de 0) dans "choices". Chaque "explanation" justifie la bonne réponse.

CONTENU DU CHAPITRE :
{material}"""


def normalize_questions(raw, expected: int) -> list[dict]:
    items = raw.get("questions", []) if isinstance(raw, dict) else raw
    out = []
    for q in items:
        try:
            qtype = str(q["type"]).upper()
            text = str(q["text"]).strip()
            if qtype not in ("SINGLE", "MULTIPLE", "SHORT") or not text:
                continue
            if qtype == "SHORT":
                correct = [str(a).strip() for a in q.get("correct", []) if str(a).strip()]
                choices = []
            else:
                choices = [str(c).strip() for c in q["choices"]]
                correct = sorted({int(i) for i in q["correct"]})
                if len(choices) < 2 or not correct or any(i < 0 or i >= len(choices) for i in correct):
                    continue
                if qtype == "SINGLE" and len(correct) != 1:
                    continue
                if qtype == "MULTIPLE" and len(correct) < 2:
                    qtype = "SINGLE" if len(correct) == 1 else qtype
            if not correct:
                continue
            out.append({"type": qtype, "text": text, "choices": choices, "correct": correct,
                        "explanation": str(q.get("explanation", "")).strip(),
                        "concept": str(q.get("concept", "")).strip()[:200]})
        except (KeyError, TypeError, ValueError):
            continue
    return out[:expected]


def generate_quiz(llm: LLM, title: str, material: str, kind: str, n: int, weak: list[str]) -> list[dict]:
    if len(material.strip()) < 200:
        raise HTTPException(422, "Contenu du chapitre insuffisant pour générer un quiz : ajoutez du texte ou des documents.")
    prompt = quiz_prompt(title, material[:14000], kind, n, weak)
    best: list[dict] = []
    for _ in range(3):
        raw = llm.complete("Tu es un générateur de quiz pédagogiques. Tu réponds uniquement en JSON valide.", prompt)
        try:
            questions = normalize_questions(parse_json(raw), n)
        except ValueError:
            continue
        if len(questions) > len(best):
            best = questions
        if len(questions) >= n:
            return questions
    if len(best) >= max(5, n // 2):
        return best  # quiz partiel acceptable : le service quiz calcule le score sur le nombre réel de questions
    raise HTTPException(502, "Le modèle n'a pas produit de quiz exploitable. Réessayez.")


# ---------------- Remédiation ----------------
def remediation(llm: LLM, title: str, material: str, band: str, wrong: list[dict]) -> dict:
    errors = "\n".join(f"- {w['text']} (notion : {w.get('concept') or 'n/a'}) — rappel : {w.get('explanation', '')}" for w in wrong)
    style = {
        "WEAK": "Explication TRÈS SIMPLIFIÉE, vocabulaire de débutant, une analogie par notion, puis 3 exercices de niveau débutant.",
        "AVERAGE": "Résumé personnalisé ciblant les erreurs, puis 3 exercices supplémentaires de difficulté moyenne.",
    }.get(band, "Résumé personnalisé puis exercices d'approfondissement.")
    user = (f"Chapitre : {title}\nQuestions ratées par l'apprenant :\n{errors or '(aucune)'}\n\n{style}\n"
            "Réponds en JSON : {\"summary\": \"texte (markdown)\", \"exercises\": [{\"statement\": \"...\", \"solution\": \"...\"}]}\n\n"
            f"CONTENU DU CHAPITRE :\n{material[:10000]}")
    raw = llm.complete(SYSTEM_BASE, user)
    try:
        data = parse_json(raw)
        return {"summary": str(data.get("summary", "")), "exercises": [
            {"statement": str(e.get("statement", "")), "solution": str(e.get("solution", ""))}
            for e in data.get("exercises", []) if isinstance(e, dict)]}
    except ValueError:
        return {"summary": raw.strip(), "exercises": []}
