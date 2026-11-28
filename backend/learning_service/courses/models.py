import uuid

from django.db import models


class Domain(models.TextChoices):
    DATA = "DATA", "Data Science et Data Engineering"
    NETWORK = "NETWORK", "Réseaux et Administration Système"
    DEV = "DEV", "Développement Informatique"
    SECURITY = "SECURITY", "Cybersécurité"


class Level(models.TextChoices):
    BEGINNER = "BEGINNER", "Débutant"
    INTERMEDIATE = "INTERMEDIATE", "Intermédiaire"
    ADVANCED = "ADVANCED", "Avancé"


class DomainRef(models.Model):
    """Domaine géré par l'administrateur (les 4 domaines historiques sont créés par défaut)."""

    code = models.CharField(max_length=10, unique=True)
    label = models.CharField(max_length=120)
    short_label = models.CharField(max_length=40)
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ["id"]


class LevelRef(models.Model):
    """Niveaux : codes fixes (l'ordre pédagogique en dépend), libellés modifiables."""

    code = models.CharField(max_length=15, unique=True)
    label = models.CharField(max_length=60)
    rank = models.PositiveSmallIntegerField()

    class Meta:
        ordering = ["rank"]


class Category(models.Model):
    name = models.CharField(max_length=80, unique=True)
    description = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["name"]


DEFAULT_DOMAINS = [("DATA", "Data Science & Data Engineering", "Data"), ("NETWORK", "Réseaux & Administration Système", "Réseaux"),
                   ("DEV", "Développement Informatique", "Développement"), ("SECURITY", "Cybersécurité", "Cybersécurité")]
DEFAULT_LEVELS = [("BEGINNER", "Débutant", 0), ("INTERMEDIATE", "Intermédiaire", 1), ("ADVANCED", "Avancé", 2)]


def ensure_taxonomy():
    """Crée les domaines et niveaux par défaut si la table est vide (idempotent)."""
    if not DomainRef.objects.exists():
        DomainRef.objects.bulk_create([DomainRef(code=c, label=l, short_label=sh) for c, l, sh in DEFAULT_DOMAINS])
    if not LevelRef.objects.exists():
        LevelRef.objects.bulk_create([LevelRef(code=c, label=l, rank=r) for c, l, r in DEFAULT_LEVELS])


class Course(models.Model):
    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Brouillon"
        PENDING = "PENDING", "En attente de validation"
        PUBLISHED = "PUBLISHED", "Publié"
        UNPUBLISHED = "UNPUBLISHED", "Dépublié"

    teacher_id = models.BigIntegerField(db_index=True)  # référence logique vers auth.User
    teacher_name = models.CharField(max_length=200)
    title = models.CharField(max_length=200)
    description = models.TextField()
    objectives = models.TextField(blank=True)
    domain = models.CharField(max_length=10, db_index=True)  # code d'un DomainRef actif
    level = models.CharField(max_length=15, db_index=True)  # code d'un LevelRef
    category = models.ForeignKey(Category, null=True, blank=True, on_delete=models.SET_NULL, related_name="courses")
    review_note = models.TextField(blank=True)  # motif de refus saisi par l'administrateur
    keywords = models.JSONField(default=list, blank=True)
    image = models.ImageField(upload_to="course_images/", null=True, blank=True)
    duration_minutes = models.PositiveIntegerField(default=0)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.DRAFT, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self):
        return self.title


class Chapter(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="chapters")
    order = models.PositiveIntegerField()
    title = models.CharField(max_length=200)
    content = models.TextField(blank=True)
    examples = models.TextField(blank=True)
    exercises = models.TextField(blank=True)

    class Meta:
        ordering = ["order"]
        constraints = [models.UniqueConstraint(fields=["course", "order"], name="uniq_chapter_order")]


class Document(models.Model):
    class FileType(models.TextChoices):
        PDF = "PDF"
        DOCX = "DOCX"
        PPTX = "PPTX"
        TXT = "TXT"

    class IndexStatus(models.TextChoices):
        PENDING = "PENDING"
        INDEXED = "INDEXED"
        FAILED = "FAILED"

    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="documents")
    chapter = models.ForeignKey(Chapter, null=True, blank=True, on_delete=models.SET_NULL, related_name="documents")
    file = models.FileField(upload_to="documents/%Y/%m/")
    original_name = models.CharField(max_length=255)
    file_type = models.CharField(max_length=4, choices=FileType.choices)
    index_status = models.CharField(max_length=8, choices=IndexStatus.choices, default=IndexStatus.PENDING)
    chunk_count = models.PositiveIntegerField(default=0)
    uploaded_at = models.DateTimeField(auto_now_add=True)


class Enrollment(models.Model):
    user_id = models.BigIntegerField(db_index=True)
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="enrollments")
    enrolled_at = models.DateTimeField(auto_now_add=True)
    last_activity_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user_id", "course"], name="uniq_enrollment")]


class CourseView(models.Model):
    """Une consultation de la page d'un cours (statistiques enseignant)."""

    user_id = models.BigIntegerField(db_index=True)
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="views")
    viewed_at = models.DateTimeField(auto_now_add=True)


class ChapterProgress(models.Model):
    class Status(models.TextChoices):
        LOCKED = "LOCKED"
        UNLOCKED = "UNLOCKED"
        READ = "READ"
        VALIDATED = "VALIDATED"

    enrollment = models.ForeignKey(Enrollment, on_delete=models.CASCADE, related_name="progress")
    chapter = models.ForeignKey(Chapter, on_delete=models.CASCADE, related_name="progress")
    status = models.CharField(max_length=9, choices=Status.choices, default=Status.LOCKED)
    first_viewed_at = models.DateTimeField(null=True, blank=True)
    validated_at = models.DateTimeField(null=True, blank=True)
    time_spent_seconds = models.PositiveIntegerField(default=0)
    attempts = models.PositiveIntegerField(default=0)
    best_score = models.PositiveSmallIntegerField(null=True, blank=True)  # meilleur score STANDARD/REMEDIAL
    last_score = models.PositiveSmallIntegerField(null=True, blank=True)
    advanced_passed = models.BooleanField(default=False)  # quiz avance reussi: chapitre suivant debloque

    class Meta:
        constraints = [models.UniqueConstraint(fields=["enrollment", "chapter"], name="uniq_progress")]


class Certificate(models.Model):
    enrollment = models.OneToOneField(Enrollment, on_delete=models.CASCADE, related_name="certificate")
    code = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    final_score = models.DecimalField(max_digits=4, decimal_places=2)
    issued_at = models.DateTimeField(auto_now_add=True)
    pdf = models.FileField(upload_to="certificates/", null=True, blank=True)


class Report(models.Model):
    """Signalement d'un cours par un apprenant, traité par un administrateur."""

    class Reason(models.TextChoices):
        INCORRECT = "INCORRECT", "Contenu incorrect"
        INAPPROPRIATE = "INAPPROPRIATE", "Contenu inapproprié"
        COPYRIGHT = "COPYRIGHT", "Droits d'auteur"
        OTHER = "OTHER", "Autre"

    class Status(models.TextChoices):
        OPEN = "OPEN", "Ouvert"
        RESOLVED = "RESOLVED", "Traité"
        DISMISSED = "DISMISSED", "Rejeté"

    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="reports")
    reporter_id = models.BigIntegerField(db_index=True)
    reason = models.CharField(max_length=14, choices=Reason.choices)
    message = models.TextField(blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN, db_index=True)
    admin_note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    handled_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
