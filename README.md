# LearnIT — plateforme d'apprentissage adaptatif par IA générative

## Présentation

**LearnIT** est une plateforme d'e-learning qui adapte le parcours de chaque apprenant à ses résultats. Les enseignants publient des cours structurés en chapitres ; l'apprenant les suit à son rythme, est évalué par des quiz générés à partir du contenu réel du cours, et reçoit selon son score des révisions, des exercices ou un approfondissement. Un assistant IA propre à chaque cours répond à ses questions.

### Le problème traité

Dans une formation en ligne classique, tous les apprenants suivent le même parcours, quel que soit leur niveau : les uns s'ennuient, les autres décrochent. LearnIT rend la progression **conditionnelle à la compréhension** : on n'avance au chapitre suivant qu'après avoir réussi, et on est accompagné quand on échoue.

### Domaines couverts

Data Science et Data Engineering · Réseaux et Administration Système · Développement Informatique · Cybersécurité (domaines, niveaux et catégories modifiables par l'administrateur).

### Ce qui a été réalisé

| Pour qui | Ce que la plateforme offre |
|---|---|
| **Apprenant** | Inscription sécurisée (ou Google), choix du domaine et du niveau, catalogue filtrable, cours en chapitres, quiz de 10 questions, parcours adaptatif, quiz avancé, bilan final et **certificat vérifiable**, recommandations personnalisées, profil complet |
| **Enseignant** | Création de cours (contenu, exemples, exercices), import de supports PDF / DOCX / PPTX / TXT, brouillon / publication, validation par l'administrateur, statistiques et suivi individuel des apprenants |
| **Administrateur** | Gestion des utilisateurs et des rôles, validation ou refus motivé des cours, gestion des domaines / niveaux / catégories, traitement des signalements, journal d'activité, supervision de l'IA |

### Fonctionnalités clés

- **Parcours adaptatif** : le score au quiz (0–10) décide de la suite — validation et approfondissement (≥ 7), révision ciblée (4–6) ou reprise des bases (≤ 3). Détail des règles en bas de page.
- **Quiz générés par IA** à partir du texte des chapitres et des documents importés.
- **Chatbot par cours** : chaque cours publié dispose de son assistant (réponses, explications, exemples, exercices, ressources), qui s'appuie uniquement sur le contenu de ce cours.
- **Résumé automatique** de chaque cours, visible sur la page du cours et depuis le bouton « Générer un résumé » des cartes.
- **Badge de niveau** (Débutant / Intermédiaire / Avancé) en haut de chaque carte de cours.
- **Recommandations hybrides** (contenu, filtrage collaboratif, règles) et **tableaux de bord** d'analyse de l'apprentissage pour l'apprenant, l'enseignant et l'administrateur.

### Comment c'est construit

Une architecture en **services indépendants** (voir le tableau ci-dessous) : une interface React et six services backend (Django et FastAPI), chacun avec sa propre base. L'IA utilise un modèle de langage cloud et une recherche vectorielle locale (RAG) isolée par cours.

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

## Fonctionnalités

- **Apprenant** : inscription (mot de passe contrôlé, Google OAuth), personnalisation domaine/niveau, catalogue filtrable (domaine, niveau, enseignant, catégorie, mots-clés), assistant IA par cours (RAG isolé par cours), chapitres → quiz de 10 questions → adaptation (≥7 / 4-6 / ≤3), quiz avancé, bilan final et certificat, recommandations, profil complet (photo, e-mail, mot de passe, objectifs, historique, suppression du compte).
- **Enseignant** : inscription directe (compte « Enseignant »), cours en chapitres (contenu, exemples, exercices), import PDF/DOCX/PPTX/TXT, brouillon / publication / dépublication, statistiques et suivi individuel. Un cours publié est soumis à validation par un administrateur (`REQUIRE_ADMIN_VALIDATION=0` pour désactiver).
- **Administrateur** : utilisateurs et rôles, validation/refus motivé des cours, domaines / niveaux / catégories, signalements, journal d'activité, supervision IA.

## Lancement (sans Docker)

Prérequis : Python 3.10+, Node.js, et une clé API d'un fournisseur de modèles cloud.

```powershell
.\start-local.ps1        #
# Application : http://localhost:5173
```

Le premier lancement crée `.venv`, installe les dépendances et génère `.env.local`. **Renseignez-y votre clé** (`LLM_API_KEY`, ou `ANTHROPIC_API_KEY` pour Claude), puis relancez. Variables disponibles : voir [.env.example](.env.example).
Données (SQLite + vecteurs) dans `.\data`, logs dans `.\logs`. Arrêt : `.\start-local.ps1 -Stop`.

**Premier administrateur** : `.\start-local.ps1 -AdminEmail admin@learnit.local` (mot de passe demandé).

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
