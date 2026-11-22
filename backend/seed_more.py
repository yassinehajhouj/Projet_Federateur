from app.database import SessionLocal
from app.models.entities import Course, Resource

db = SessionLocal()
try:
    c_ai = db.query(Course).filter(Course.subject == "Intelligence Artificielle").first()
    c_web = db.query(Course).filter(Course.subject == "Développement Web").first()

    if c_ai:
        ai_res = [
            Resource(
                course_id=c_ai.id,
                title="Introduction au Machine Learning & Réseaux de Neurones (PDF)",
                description="Concepts fondamentaux d'apprentissage supervisé, non supervisé et rétropropagation.",
                resource_type="pdf",
                level="debutant",
                content_text="Concepts : Régression linéaire, classification binaire, fonctions d'activation (ReLU, Sigmoid)."
            ),
            Resource(
                course_id=c_ai.id,
                title="Comprendre l'Architecture Transformer et l'Attention Mécanisme",
                description="Vidéo explicative sur Self-Attention, Multi-Head Attention et modèles GPT.",
                resource_type="video",
                level="intermediaire",
                external_url="https://www.youtube.com/watch?v=wjZofJX0v4U",
                content_text="Architecture Transformer : Q (Query), K (Key), V (Value), Softmax(QK^T / sqrt(d_k)) * V."
            ),
            Resource(
                course_id=c_ai.id,
                title="Exercice Pratique : Implémentation d'un Pipeline RAG avec Embeddings",
                description="Construction d'un système de recherche sémantique avec vectorisation et similarité cosinus.",
                resource_type="exercise",
                level="avance",
                content_text="Énoncé : Implémentez une classe RAGRetriever qui segmente un texte en chunks et calcule la similarité cosinus avec all-minilm."
            ),
            Resource(
                course_id=c_ai.id,
                title="Corrigé & Code Source du Pipeline RAG",
                description="Solution complète documentée en Python avec NumPy et Ollama.",
                resource_type="solution",
                level="avance",
                content_text="def retrieve(query, chunks): q_vec = embed(query); scores = [cosine(q_vec, embed(c)) for c in chunks]; return top_k(scores)"
            )
        ]
        db.add_all(ai_res)

    if c_web:
        web_res = [
            Resource(
                course_id=c_web.id,
                title="Guide des composants React 19 et Hooks Modernes (PDF)",
                description="useState, useEffect, useMemo, custom hooks et bonnes pratiques de composition UI.",
                resource_type="pdf",
                level="debutant",
                content_text="Les Hooks permettent d'utiliser l'état local et d'autres fonctionnalités de React sans écrire de classes."
            ),
            Resource(
                course_id=c_web.id,
                title="Tutoriel Vidéo : Créer une API REST ultra-rapide avec FastAPI",
                description="Architecture de routes, Pydantic, injection de dépendances et sécurité JWT.",
                resource_type="video",
                level="intermediaire",
                external_url="https://www.youtube.com/watch?v=0sOvCWFmrtA"
            ),
            Resource(
                course_id=c_web.id,
                title="Exercice Pratique : Authentification JWT complète et Middleware",
                description="Mise en place d'un flux de connexion sécurisé avec refresh tokens et rôles RBAC.",
                resource_type="exercise",
                level="intermediaire",
                content_text="Créez un middleware de vérification de token et un décorateur require_role(['admin'])."
            ),
            Resource(
                course_id=c_web.id,
                title="Corrigé du flux d'authentification sécurisé",
                description="Implémentation de référence avec bcrypt et PyJWT.",
                resource_type="solution",
                level="intermediaire",
                content_text="def verify_token(token): payload = jwt.decode(token, SECRET, algorithms=['HS256']); return payload"
            ),
            Resource(
                course_id=c_web.id,
                title="Optimisation Avancée : SSR, Caching Redis et Micro-Frontends",
                description="Techniques d'ingénierie web pour applications à fort trafic et scalabilité.",
                resource_type="course",
                level="avance",
                content_text="Stratégies de cache HTTP, Stale-While-Revalidate, CDN Edge Workers et hydratation partielle."
            )
        ]
        db.add_all(web_res)

    db.commit()
    print("Additional resources seeded successfully!")
finally:
    db.close()
