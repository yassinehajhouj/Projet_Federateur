# LearnTEA — Architecture globale (Phase 1)

## 1. Vue d'ensemble

```
                        ┌──────────────────────────┐
                        │  Frontend React (Vite)   │  Tailwind · Axios · Recharts
                        │  3 espaces : User/Teacher/Admin
                        └────────────┬─────────────┘
                                     │ HTTPS + JWT (Bearer)
                        ┌────────────▼─────────────┐
                        │  Gateway Nginx (:80)     │  routage par préfixe
                        └──┬────┬────┬────┬────┬───┘
        /api/auth ─────────┘    │    │    │    └──────── /api/analytics
        /api/learning ──────────┘    │    └────────────── /api/reco
                        /api/ai      /api/quiz
 ┌────────────┐ ┌─────────────┐ ┌──────────┐ ┌───────────┐ ┌──────────┐ ┌─────────────┐
 │ auth       │ │ learning    │ │ ai       │ │ quiz      │ │ reco     │ │ analytics   │
 │ Django+DRF │ │ Django+DRF  │ │ FastAPI  │ │ FastAPI   │ │ FastAPI  │ │ FastAPI     │
 │ :8001      │ │ :8002       │ │ :8003    │ │ :8004     │ │ :8005    │ │ :8006       │
 └─────┬──────┘ └──────┬──────┘ └──┬───┬───┘ └─────┬─────┘ └────┬─────┘ └──────┬──────┘
       │               │           │   │           │            │              │
  PG learntea_auth  PG learntea_   │   │      PG learntea_      │         PG (lecture seule
                    learning       │   │      quiz              │         sur les 3 bases)
                              ChromaDB MongoDB                  │
                              (vecteurs) (conversations, logs)  │
                                                    Redis (file de tâches asynchrones)
```

### Principes
- **Django = métier** (utilisateurs, rôles, cours, chapitres, documents, inscriptions, progression, certificats).
- **FastAPI = services spécialisés** (IA/RAG, quiz adaptatifs, recommandation, analytics).
- **Une base logique par service** dans une même instance PostgreSQL (hébergée en prod). Aucune clé étrangère inter-bases : les références sont des identifiants entiers (`user_id`, `course_id`, `chapter_id`) validés par appel API.
- **Authentification** : `auth` émet des JWT (access 15 min + refresh 7 j) signés HS256 avec `JWT_SECRET` partagé. Chaque autre service valide le jeton localement (claims : `sub`, `role`, `email`) — pas d'appel réseau par requête.
- **Autorisation** : USER, TEACHER, ADMIN vérifiés dans chaque service. Un enseignant n'accède qu'à ses cours (`course.teacher_id == sub`).
- **Appels inter-services** : REST synchrone avec en-tête `X-Internal-Token` (secret interne) + propagation du JWT utilisateur. Traitements longs (indexation de document, génération de quiz) : tâches de fond FastAPI (`BackgroundTasks`) en V1, file Redis/RQ ensuite.
- **Isolation des données** : voir §5.

## 2. Responsabilités des services

| Service | Stack | Base | Responsabilités |
|---|---|---|---|
| auth (8001) | Django + DRF + SimpleJWT | PG `learntea_auth` | Inscription, connexion, Google OAuth2, reset mot de passe, profils, préférences domaine/niveau, rôles, gestion admin des utilisateurs |
| learning (8002) | Django + DRF | PG `learntea_learning` | Cours, chapitres, documents (stockage), inscriptions, progression, déblocage, certificats, validation/publication |
| ai (8003) | FastAPI + LangChain | Chroma + Mongo | Extraction/chunking/embeddings, RAG, assistant par cours, résumés, génération de quiz/exercices, explications |
| quiz (8004) | FastAPI + SQLAlchemy | PG `learntea_quiz` | Quiz/questions/tentatives, notation, cas Excellent/Moyen/Faible, quiz adaptatifs, ordre de déblocage |
| reco (8005) | FastAPI + scikit-learn | lecture PG | Hybride content-based + collaboratif + règles pédagogiques |
| analytics (8006) | FastAPI + pandas | lecture PG | KPI, détection d'apprenants en difficulté, stats enseignant/admin |

## 3. Flux clé : parcours adaptatif

1. Enseignant crée cours/chapitres → `learning`, puis téléverse des documents → `learning` stocke le fichier et appelle `ai /index` (async). `ai` extrait → chunks → embeddings → vecteurs SQLite (filtre `course_id`, métadonnées `chapter_id`, `document_id`, `page`).
2. L'apprenant termine un chapitre → `learning` marque `READ` → front appelle `quiz /quizzes/generate` → `quiz` demande à `ai /generate/quiz` (RAG limité au chapitre) 10 questions → persiste.
3. Soumission → `quiz` note, classe le résultat :
   - **7–10 EXCELLENT** : chapitre `VALIDATED`, quiz avancé + exercices proposés ; le chapitre suivant se débloque après validation du quiz avancé.
   - **4–6 MOYEN** : `ai /generate/summary` personnalisé sur les concepts ratés + exercices + nouveau quiz après révision.
   - **0–3 FAIBLE** : explication simplifiée + exercices débutant + nouveau quiz.
4. `quiz` notifie `learning` (`POST /internal/progress/`) pour mettre à jour la progression/déblocage et émet un événement vers `analytics` ; `reco` recalcule les recommandations.
5. Dernier chapitre validé → `learning` génère le bilan final + certificat (PDF, code de vérification UUID).

## 4. Modèle de données

### PostgreSQL `learntea_auth` (service auth)
- **User**(id, email UNIQUE, first_name, last_name, password, role ∈ USER|TEACHER|ADMIN, is_active, email_verified, google_sub UNIQUE NULL, onboarding_completed, date_joined, last_login)
- **LearnerDomainLevel**(id, user→User, domain ∈ DATA|NETWORK|DEV|SECURITY, level ∈ BEGINNER|INTERMEDIATE|ADVANCED, UNIQUE(user,domain))
- **TeacherRequest** (processus contrôlé) (id, user→User, motivation, status, reviewed_by, created_at)

### PostgreSQL `learntea_learning` (service learning)
- **Course**(id, teacher_id, teacher_name, title, description, objectives, domain, level, keywords[], image, duration_minutes, status ∈ DRAFT|PENDING|PUBLISHED|UNPUBLISHED, created_at, updated_at)
- **Chapter**(id, course→Course, order, title, content, UNIQUE(course,order))
- **Document**(id, course→Course, chapter→Chapter NULL, file, file_type ∈ PDF|DOCX|PPTX|TXT, original_name, index_status ∈ PENDING|INDEXED|FAILED, chunk_count, uploaded_at)
- **Enrollment**(id, user_id, course→Course, enrolled_at, last_activity_at, completed_at NULL, UNIQUE(user_id,course))
- **CourseView**(id, user_id, course, viewed_at) — stat « personnes ayant consulté »
- **ChapterProgress**(id, enrollment→Enrollment, chapter→Chapter, status ∈ LOCKED|UNLOCKED|READ|VALIDATED, first_viewed_at, validated_at, time_spent_seconds, UNIQUE(enrollment,chapter))
- **Certificate**(id, enrollment 1-1, code UUID UNIQUE, final_score, issued_at, pdf)

### PostgreSQL `learntea_quiz` (service quiz, SQLAlchemy)
- **quizzes**(id, chapter_id, user_id NULL, kind ∈ STANDARD|ADVANCED|REMEDIAL, difficulty, created_at)
- **questions**(id, quiz_id, position, type ∈ SINGLE|MULTIPLE|SHORT, text, choices JSON, correct JSON, explanation, concept, source_refs JSON)
- **attempts**(id, quiz_id, user_id, attempt_no, score, band ∈ EXCELLENT|AVERAGE|WEAK, started_at, submitted_at, duration_seconds)
- **answers**(id, attempt_id, question_id, response JSON, is_correct)
- **concept_mastery**(user_id, course_id, concept, mastered_count, failed_count) — alimente reco/analytics

### MongoDB `learntea_ai`
- **conversations** `{_id, user_id, course_id, title, created_at, messages:[{role, content, sources:[{document_id, chunk_id, page}], ts}]}` index (user_id, course_id)
- **ai_events** `{type, user_id, course_id, chapter_id, latency_ms, model, ts}` — supervision IA (admin)

### ChromaDB
- Collection **`course_{course_id}`** : `id=doc{document_id}-c{n}`, `document`, `metadata{course_id, chapter_id, document_id, filename, page}`. Une collection par cours garantit qu'un assistant ne voit jamais les documents d'un autre cours.

### Relations inter-bases (logiques)
`user_id` (auth) ← Enrollment/Attempt/Conversation ; `course_id`/`chapter_id` (learning) ← Quiz/Chroma/Conversation. Intégrité vérifiée côté service appelant (existence + droits) ; suppression d'un cours → événement qui purge Chroma, quiz et conversations.

## 5. Isolation et sécurité
- Par utilisateur : toutes les requêtes filtrent sur `sub` du JWT ; les conversations sont lues avec `user_id = sub`.
- Par cours : vecteurs filtrés par `course_id` ; l'ai-service vérifie l'inscription (ou la propriété) via `learning` avant tout RAG.
- Enseignant : filtre `course.teacher_id = sub` ; admin : accès global.
- Mots de passe : validateurs Django (8+, maj, min, chiffre, spécial) ; PBKDF2/Argon2 ; throttling DRF sur login/reset ; CORS restreint ; secrets uniquement via variables d'environnement ; uploads limités (type, 20 Mo).

## 6. Déploiement
Chaque service est sans état (processus indépendant). Local : SQLite + vecteurs SQLite, LLM/embeddings via API cloud. Prod : PostgreSQL managé (variables `POSTGRES_*`), stockage objet S3-compatible pour les documents (`django-storages`), secrets via le gestionnaire du cloud.

## 7. Design (d'après les maquettes fournies)
- Marque : **LearnIT / LearnTEA**, sidebar à gauche, en-tête « Student/Instructor space / page », cartes à coins arrondis (`rounded-2xl`), fond `#F7F8FC`.
- Tokens Tailwind : `primary #2563EB` (bleu), `secondary #6D4AD6` (violet), `ink #1F1B3A`, `surface #FFFFFF`, accents de catégorie (Data violet clair, Math vert, Dev bleu, Visualisation orange, Design rose, Business vert).
- Espace apprenant : bannière « Votre prochaine étape commence ici », recherche ⌘K, filtres par domaine (pills), grille de cartes numérotées avec « Reprendre/Explorer » + « Générer un résumé », section « Recommandé pour vous ».
- Espace enseignant : KPI (cours publiés, inscrits, taux de réussite, contenus à relire), tableau « Mes cours » avec progression moyenne, carte « Studio IA » (document source + type de quiz → « Générer un brouillon »), file « À relire avant publication » (contrôle humain du contenu généré), résultats par concept.

## 8. Plan de livraison
Phases 1→9 du cahier des charges. Phase 1 (ce dossier) : arborescence, schéma, squelettes des 6 services, Docker Compose, bases PG/Mongo/Chroma.

## 9. Lancement
```powershell
.\start-local.ps1     # voir README.md ; clés API du modèle cloud dans .env.local
```
