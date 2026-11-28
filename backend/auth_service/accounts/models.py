from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.contrib.auth.models import PermissionsMixin
from django.db import models
from django.utils import timezone


class Role(models.TextChoices):
    USER = "USER", "Apprenant"
    TEACHER = "TEACHER", "Enseignant"
    ADMIN = "ADMIN", "Administrateur"


class Domain(models.TextChoices):
    DATA = "DATA", "Data Science et Data Engineering"
    NETWORK = "NETWORK", "Réseaux et Administration Système"
    DEV = "DEV", "Développement Informatique"
    SECURITY = "SECURITY", "Cybersécurité"


class Level(models.TextChoices):
    BEGINNER = "BEGINNER", "Débutant"
    INTERMEDIATE = "INTERMEDIATE", "Intermédiaire"
    ADVANCED = "ADVANCED", "Avancé"


class UserManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, email, password=None, **extra):
        if not email:
            raise ValueError("L'adresse e-mail est obligatoire.")
        email = self.normalize_email(email).lower()
        extra.setdefault("role", Role.USER)  # l'inscription publique ne crée que des USER
        user = self.model(email=email, **extra)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password, **extra):
        extra.update(role=Role.ADMIN, is_staff=True, is_superuser=True, email_verified=True)
        return self.create_user(email, password, **extra)


class User(AbstractBaseUser, PermissionsMixin):
    email = models.EmailField(unique=True)
    first_name = models.CharField("prénom", max_length=100)
    last_name = models.CharField("nom", max_length=100)
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.USER, db_index=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    email_verified = models.BooleanField(default=False)
    google_sub = models.CharField(max_length=64, unique=True, null=True, blank=True)
    onboarding_completed = models.BooleanField(default=False)
    avatar = models.TextField(blank=True, default="")  # data-URL JPEG 192 px (redimensionné côté serveur)
    goals = models.TextField("objectifs d'apprentissage", blank=True, default="", max_length=1000)
    date_joined = models.DateTimeField(default=timezone.now)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["first_name", "last_name"]
    objects = UserManager()

    class Meta:
        ordering = ["-date_joined"]

    def __str__(self):
        return self.email


class LearnerDomainLevel(models.Model):
    """Niveau choisi par l'apprenant pour chaque domaine (formulaire de première connexion)."""

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="domain_levels")
    domain = models.CharField(max_length=10)  # code géré par l'administrateur (service learning)
    level = models.CharField(max_length=15, choices=Level.choices)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "domain"], name="uniq_user_domain")]


class TeacherRequest(models.Model):
    """Processus contrôlé d'attribution du rôle TEACHER : demande -> validation par un ADMIN."""

    class Status(models.TextChoices):
        PENDING = "PENDING"
        APPROVED = "APPROVED"
        REJECTED = "REJECTED"

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="teacher_requests")
    motivation = models.TextField()
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    reviewed_by = models.ForeignKey(
        User, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
