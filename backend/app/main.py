import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.config import settings
from app.database import engine, Base, SessionLocal
from app.models.entities import (
    User, Course, Resource, PlatformSetting, Quiz, Summary, FlashcardSet, Enrollment
)
from app.services.auth import get_password_hash
from app.routers import (
    auth, courses, resources, ai, recommendations, analytics, admin
)

# Create database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="LearnTAE API",
    description="Backend de la plateforme d'apprentissage adaptatif avec IA générative (Ollama & RAG)",
    version="2.0.0"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount uploads static directory
settings.UPLOAD_PATH.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(settings.UPLOAD_PATH)), name="uploads")

# Include Routers
app.include_router(auth.router)
app.include_router(courses.router)
app.include_router(resources.router)
app.include_router(ai.router)
app.include_router(recommendations.router)
app.include_router(analytics.router)
app.include_router(admin.router)

@app.get("/")
def root():
    return {
        "status": "online",
        "platform": "LearnTAE - Plateforme d'apprentissage adaptatif",
        "version": "2.0.0",
        "ollama_model": settings.OLLAMA_DEFAULT_MODEL
    }

# Seed default data on startup
@app.on_event("startup")
def seed_database():
    db = SessionLocal()
    try:
        # 1. Admin
        admin_user = db.query(User).filter(User.email == "admin@learntae.com").first()
        if not admin_user:
            admin_user = User(
                first_name="Admin",
                last_name="Système",
                email="admin@learntae.com",
                password_hash=get_password_hash("Admin@1234!"),
                role="admin",
                bio="Administrateur principal de la plateforme LearnTAE.",
                is_active=True
            )
            db.add(admin_user)
            db.commit()
            db.refresh(admin_user)

        # 2. Teacher
        teacher_user = db.query(User).filter(User.email == "enseignant@learntae.com").first()
        if not teacher_user:
            teacher_user = User(
                first_name="Dr. Amina",
                last_name="Mansouri",
                email="enseignant@learntae.com",
                password_hash=get_password_hash("Prof@1234!"),
                role="enseignant",
                bio="Enseignante-chercheuse en Systèmes d'Information et IA.",
                is_active=True
            )
            db.add(teacher_user)
            db.commit()
            db.refresh(teacher_user)

        # 3. Student
        student_user = db.query(User).filter(User.email == "apprenant@learntae.com").first()
        if not student_user:
            student_user = User(
                first_name="Karim",
                last_name="Benali",
                email="apprenant@learntae.com",
                password_hash=get_password_hash("Student@1234!"),
                role="apprenant",
                bio="Étudiant passionné par les systèmes Linux, le machine learning et le développement web.",
                is_active=True
            )
            db.add(student_user)
            db.commit()
            db.refresh(student_user)

        # 4. Initial Courses
        if db.query(Course).count() == 0:
            c_linux = Course(
                title="Administration Système & Fondamentaux Linux",
                description="Maîtrisez la ligne de commande, la gestion des utilisateurs, les processus, les permissions et les services sous Linux.",
                subject="Linux",
                category="Systèmes & Réseaux",
                level="debutant",
                teacher_id=teacher_user.id
            )
            c_python = Course(
                title="Programmation Python & Algorithmique Avancée",
                description="Apprenez les structures de données, la programmation orientée objet, le traitement de données et l'automatisation avec Python.",
                subject="Python",
                category="Développement Logiciel",
                level="debutant",
                teacher_id=teacher_user.id
            )
            c_ai = Course(
                title="Intelligence Artificielle & Modèles Génératifs",
                description="Fondements du Machine Learning, Deep Learning, architectures Transformers, LLM et systèmes RAG modernes.",
                subject="Intelligence Artificielle",
                category="Data & IA",
                level="intermediaire",
                teacher_id=teacher_user.id
            )
            c_web = Course(
                title="Développement Web Moderne avec React & FastAPI",
                description="Conception d'applications web complètes, API REST performantes, architectures réactives et authentification sécurisée.",
                subject="Développement Web",
                category="Génie Logiciel",
                level="intermediaire",
                teacher_id=teacher_user.id
            )
            db.add_all([c_linux, c_python, c_ai, c_web])
            db.commit()
            db.refresh(c_linux)
            db.refresh(c_python)
            db.refresh(c_ai)
            db.refresh(c_web)

            # 5. Resources for Linux (all 3 levels)
            res_linux = [
                # Débutant
                Resource(
                    course_id=c_linux.id,
                    title="Guide des commandes Linux indispensables (PDF)",
                    description="Fiche mémo complète sur bash, navigation, gestion des répertoires et redirection des flux.",
                    resource_type="pdf",
                    level="debutant",
                    external_url="https://ubuntu.com/tutorials/command-line-for-beginners",
                    content_text="Commandes de base : ls, cd, pwd, mkdir, rm, cp, mv, cat, grep, man. Notions de flux standard stdin, stdout, stderr."
                ),
                Resource(
                    course_id=c_linux.id,
                    title="Introduction à Linux et au Terminal Bash",
                    description="Vidéo pédagogique pas à pas pour débuter sereinement sur Ubuntu et Debian.",
                    resource_type="video",
                    level="debutant",
                    external_url="https://www.youtube.com/watch?v=s3ii48qYBxA",
                    content_text="Présentation de l'arborescence racine, des concepts de répertoires utilisateurs et des alias pratiques."
                ),
                Resource(
                    course_id=c_linux.id,
                    title="Exercice Pratique 1 : Manipulation de fichiers & Dossiers",
                    description="TP d'application : création d'une arborescence de projet et gestion des accès.",
                    resource_type="exercise",
                    level="debutant",
                    content_text="Énoncé : Créez une arborescence /home/etudiant/projets/ avec des sous-dossiers src, docs, tests. Copiez un fichier de test et renommez-le."
                ),
                Resource(
                    course_id=c_linux.id,
                    title="Corrigé & Solution de l'Exercice Pratique 1",
                    description="Solution détaillée commentée avec les commandes exactes.",
                    resource_type="solution",
                    level="debutant",
                    content_text="Solution : mkdir -p ~/projets/{src,docs,tests} && touch ~/projets/src/main.sh && chmod +x ~/projets/src/main.sh"
                ),
                # Intermédiaire
                Resource(
                    course_id=c_linux.id,
                    title="Gestion des Droits, Utilisateurs et Processus (Cours détaillé)",
                    description="Comprendre le modèle de sécurité UNIX, chmod, chown, sudoers, ps, top et kill.",
                    resource_type="course",
                    level="intermediaire",
                    content_text="Les 3 classes d'accès : User, Group, Others. Les 3 permissions : Read (4), Write (2), Execute (1). Commandes : chmod 755, chown -R, systemctl status."
                ),
                Resource(
                    course_id=c_linux.id,
                    title="Tutoriel : Automatisation avec Bash Scripts et Crontab",
                    description="Création de scripts d'automatisation et planification de tâches récurrentes.",
                    resource_type="tutorial",
                    level="intermediaire",
                    external_url="https://www.youtube.com/watch?v=e7BufAVwDiM",
                    content_text="Syntaxe Bash : variables, conditions if/else, boucles for/while, gestion des codes retour $? et arguments $1, $2."
                ),
                Resource(
                    course_id=c_linux.id,
                    title="Exercice Pratique 2 : Script de sauvegarde automatisée",
                    description="Conception d'un script bash de backup compressé tar.gz avec rotation quotidienne.",
                    resource_type="exercise",
                    level="intermediaire",
                    content_text="Créez un script backup.sh qui archive /var/log dans /backups avec la date du jour et supprime les archives de plus de 7 jours."
                ),
                Resource(
                    course_id=c_linux.id,
                    title="Corrigé & Script de Sauvegarde Optimisé",
                    description="Corrigé complet avec gestion des erreurs et journalisation.",
                    resource_type="solution",
                    level="intermediaire",
                    content_text="tar -czf /backups/backup_$(date +%F).tar.gz /var/log && find /backups -name '*.tar.gz' -mtime +7 -delete"
                ),
                # Avancé
                Resource(
                    course_id=c_linux.id,
                    title="Sécurisation Avancée du Noyau et Firewall iptables/nftables",
                    description="Guide avancé pour durcir la sécurité d'un serveur Linux en production.",
                    resource_type="pdf",
                    level="avance",
                    external_url="https://wiki.archlinux.org/title/Security",
                    content_text="Configuration de SSH avec clés Ed25519, désactivation de root login, Fail2ban, configuration de UFW et nftables."
                ),
                Resource(
                    course_id=c_linux.id,
                    title="Atelier Vidéo : Monitoring et Dépannage Système Avancé (htop, journalctl, strace)",
                    description="Analyse des performances noyau, goulets d'étranglement mémoire et audit des appels système.",
                    resource_type="video",
                    level="avance",
                    external_url="https://www.youtube.com/watch?v=yxb3jV2_H0o",
                    content_text="Diagnostic de charge CPU avec vmstat, iostat, lsof, journalctl -u et strace -p."
                )
            ]
            db.add_all(res_linux)

            # 6. Resources for Python
            res_python = [
                # Débutant
                Resource(
                    course_id=c_python.id,
                    title="Fondamentaux de la Syntaxe Python (Cours complet)",
                    description="Variables, types de données primitifs, conditions et boucles en Python 3.",
                    resource_type="course",
                    level="debutant",
                    content_text="Types : int, float, str, bool, list, dict, tuple. Boucles for in, while. Fonctions def et return."
                ),
                Resource(
                    course_id=c_python.id,
                    title="Tutoriel Vidéo : Premiers pas avec Python",
                    description="Installation, environnement virtuel et écriture des premiers programmes.",
                    resource_type="video",
                    level="debutant",
                    external_url="https://www.youtube.com/watch?v=rfscVS0vtbw"
                ),
                Resource(
                    course_id=c_python.id,
                    title="Exercice Débutant : Manipuler des listes et dictionnaires",
                    description="Écriture de fonctions de filtrage et d'agrégation statistique simple.",
                    resource_type="exercise",
                    level="debutant",
                    content_text="Écrire une fonction filtrer_pairs(nombres) qui prend une liste et renvoie uniquement les nombres pairs au carré."
                ),
                Resource(
                    course_id=c_python.id,
                    title="Corrigé de l'exercice Listes & Dictionnaires",
                    description="Solutions en style impératif et par list comprehension.",
                    resource_type="solution",
                    level="debutant",
                    content_text="def filtrer_pairs(nums): return [x**2 for x in nums if x % 2 == 0]"
                ),
                # Intermédiaire
                Resource(
                    course_id=c_python.id,
                    title="Programmation Orientée Objet en Python",
                    description="Classes, héritage, polymorphisme, méthodes spéciales dunder et encapsulation.",
                    resource_type="course",
                    level="intermediaire",
                    content_text="class CompteBancaire: def __init__(self, titulaire): self._solde = 0; @property def solde(self): return self._solde"
                ),
                Resource(
                    course_id=c_python.id,
                    title="Exercice Intermédiaire : Gestionnaire de Tâches en POO",
                    description="Concevoir une architecture orientée objet avec sérialisation JSON.",
                    resource_type="exercise",
                    level="intermediaire",
                    content_text="Créer les classes Task, TaskList, et un exportateur JSON/CSV avec gestion d'exceptions."
                ),
                # Avancé
                Resource(
                    course_id=c_python.id,
                    title="Programmation Asynchrone avec asyncio et Décorateurs Avancés",
                    description="Coroutines, event loops, tâches concurrentes et métaclasses en Python.",
                    resource_type="pdf",
                    level="avance",
                    content_text="async def fetch_data(): async with aiohttp.ClientSession() as s: ... Décorateurs avec arguments et functools.wraps."
                )
            ]
            db.add_all(res_python)

            # Enroll student Karim to Linux and Python
            enr1 = Enrollment(student_id=student_user.id, course_id=c_linux.id, progress=45.0)
            enr2 = Enrollment(student_id=student_user.id, course_id=c_python.id, progress=70.0)
            db.add_all([enr1, enr2])

            db.commit()

        # Seed sample quiz and activity for student Karim
        if db.query(Quiz).count() == 0:
            sample_quiz = Quiz(
                user_id=student_user.id,
                title="Quiz Évaluation Initiale – Commandes Fondamentales Linux",
                doc_name="Support_Linux_Bases.pdf",
                quiz_type="qcm",
                num_questions=3,
                score=100.0,
                total_points=3,
                earned_points=3,
                questions_json='[{"id":1,"question":"Quelle commande permet d\'afficher le répertoire courant ?","type":"qcm","options":["pwd","ls","cd","dir"],"correct_answer":"pwd","explanation":"pwd signifie Print Working Directory.","hint":"3 lettres commençant par p."},{"id":2,"question":"Quel symbole redirige la sortie standard en écrasant le fichier cible ?","type":"qcm","options":[">",">>","<","|"],"correct_answer":">","explanation":"> écrase tandis que >> concatène.","hint":"Un chevron simple."},{"id":3,"question":"Quelle option de rm permet de supprimer récursivement un dossier ?","type":"qcm","options":["-r","-f","-d","-v"],"correct_answer":"-r","explanation":"L\'option -r (ou -R) effectue une suppression récursive.","hint":"Lettre pour récursif."}]',
                answers_json='[{"question_id":1,"question":"Quelle commande permet d\'afficher le répertoire courant ?","type":"qcm","user_answer":"pwd","correct_answer":"pwd","is_correct":true,"explanation":"pwd signifie Print Working Directory.","feedback":"Excellente réponse !"},{"question_id":2,"question":"Quel symbole redirige la sortie standard en écrasant le fichier cible ?","type":"qcm","user_answer":">","correct_answer":">","is_correct":true,"explanation":"> écrase tandis que >> concatène.","feedback":"Excellente réponse !"},{"question_id":3,"question":"Quelle option de rm permet de supprimer récursivement un dossier ?","type":"qcm","user_answer":"-r","correct_answer":"-r","is_correct":true,"explanation":"L\'option -r effectue une suppression récursive.","feedback":"Excellente réponse !"}]',
                completed=True
            )
            sample_summary = Summary(
                user_id=student_user.id,
                title="Synthèse Essentielle – Architecture du Système Linux",
                doc_name="Support_Linux_Bases.pdf",
                target_pages=1,
                content="# Synthèse : Architecture du Système Linux\n\n## 1. Le Noyau (Kernel)\nLe noyau Linux gère directement les ressources matérielles (CPU, RAM, périphériques) et orchestre les processus.\n\n## 2. Le Shell & L'Arborescence\nL'arborescence unique débute à la racine `/`. Les utilisateurs évoluent dans `/home` et les fichiers de configuration se trouvent dans `/etc`.\n\n## 3. Permissions et Sécurité\nChaque ressource appartient à un propriétaire et à un groupe avec des permissions en lecture, écriture et exécution (rwx)."
            )
            sample_flashcards = FlashcardSet(
                user_id=student_user.id,
                title="Fiches Mémo – Commandes Linux Fondamentales",
                doc_name="Support_Linux_Bases.pdf",
                cards_count=4,
                cards_json='[{"id":1,"front":"Quelle est la fonction de la commande \'chmod\' ?","back":"Modifier les permissions de lecture (r), écriture (w) et exécution (x) d\'un fichier ou dossier.","tag":"Sécurité"},{"id":2,"front":"Que fait la commande \'grep\' ?","back":"Recherche des motifs textuels ou expressions régulières dans des fichiers ou flux de données.","tag":"Recherche"},{"id":3,"front":"Quelle est la différence entre \'>\' et \'>>\' ?","back":"> écrase le fichier cible avec la sortie de la commande, alors que >> ajoute à la fin du fichier sans effacer son contenu.","tag":"Flux"},{"id":4,"front":"Que signifie le code de permission 755 ?","back":"Propriétaire : rwx (7), Groupe : r-x (5), Autres : r-x (5). Permet l\'exécution et la lecture à tous, mais l\'écriture au propriétaire seul.","tag":"Permissions"}]'
            )
            db.add_all([sample_quiz, sample_summary, sample_flashcards])
            db.commit()

    finally:
        db.close()
