# LearnTEA — plateforme d'apprentissage adaptatif par IA générative

Architecture détaillée : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

| Service | Stack | Port | Rôle |
|---|---|---|---|
| frontend | Vite + React | 5173 | Interface, proxy `/api/*` vers les services |
| auth | Django + DRF | 8001 | Comptes, JWT, Google OAuth, rôles, préférences |
| learning | Django + DRF | 8002 | Cours, chapitres, documents, inscriptions, progression, certificats |
| ai | FastAPI | 8003 | RAG (vecteurs SQLite, LLM cloud), assistant par cours, génération de quiz/résumés |
| quiz | FastAPI + SQLAlchemy | 8004 | Notation, adaptation 7–10 / 4–6 / 0–3, déblocage |
| reco | FastAPI | 8005 | Recommandation hybride (contenu + collaboratif + règles) |
| analytics | FastAPI | 8006 | Learning analytics (apprenant / enseignant / admin) |

## Lancement (sans Docker)

Prérequis : Python 3.10+, Node.js, et une clé API d'un fournisseur de modèles cloud.

```powershell
.\start-local.ps1        # ou double-clic sur start-local.bat
# Application : http://localhost:5173
```

Le premier lancement crée `.venv`, installe les dépendances et génère `.env.local`. **Renseignez-y votre clé** (`LLM_API_KEY`, ou `ANTHROPIC_API_KEY` pour Claude), puis relancez. Variables disponibles : voir [.env.example](.env.example).
Données (SQLite + vecteurs) dans `.\data`, logs dans `.\logs`. Arrêt : `.\start-local.ps1 -Stop`.

**Premier administrateur** : `.\start-local.ps1 -AdminEmail admin@learntea.local` (mot de passe demandé).

**LLM et embeddings** : `LLM_PROVIDER=openai` accepte toute API compatible OpenAI (changer `LLM_BASE_URL` et `LLM_MODEL`) ; `LLM_PROVIDER=anthropic` utilise Claude. Les embeddings passent par un endpoint `/embeddings` compatible OpenAI (`EMBEDDING_*`), à renseigner séparément avec Claude.

**Google OAuth** : créez un client OAuth « Application Web » (origine autorisée `http://localhost:8080` ou `:5173`), puis renseignez `GOOGLE_CLIENT_ID` (backend) et `VITE_GOOGLE_CLIENT_ID` (frontend, à fournir au build/dev).

## Développement frontend

```bash
cd frontend && npm install && npm run dev      # http://localhost:5173, /api proxifié vers les services locaux
```

## Tests

```bash
cd backend/auth_service     && USE_SQLITE=1 JWT_SECRET=... python manage.py test
cd backend/learning_service && USE_SQLITE=1 python manage.py test
cd backend/ai_service       && python -m pytest tests
cd backend/quiz_service     && python -m pytest tests
cd backend/reco_service     && python -m pytest tests
cd backend/analytics_service && python -m pytest tests
cd frontend && npm test && npm run build
```

## Parcours adaptatif (règles implémentées)

1. Lecture du chapitre → « J'ai terminé » → quiz de 10 questions généré par le LLM **à partir du contenu réel** (texte du chapitre + passages RAG des documents).
2. Score **7–10** : chapitre validé, quiz avancé + exemples/exercices ; le chapitre suivant se débloque après réussite du quiz avancé (≥ 7).
3. Score **4–6** : erreurs identifiées, résumé personnalisé, exercices, assistant, nouveau quiz de révision.
4. Score **0–3** : message de révision, explication simplifiée, exercices débutant, nouveau quiz.
5. Dernier chapitre terminé : cours complété, bilan final et certificat (code vérifiable).
