import base64
import io

import jwt
from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.db import transaction
from django.db.models import Count, Q
from django.utils import timezone
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import generics, status
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny

from .models import LearnerDomainLevel, Role, TeacherRequest, User
from .permissions import IsAdminRole, IsInternalService
from .serializers import (
    AdminUserSerializer, ChangePasswordSerializer, LoginSerializer, PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer, PreferencesSerializer, RegisterSerializer,
    TeacherRequestSerializer, UserSerializer,
)
from .tokens import decode, issue_tokens


def auth_payload(user):
    user.last_login = timezone.now()
    user.save(update_fields=["last_login"])
    return {**issue_tokens(user), "user": UserSerializer(user).data}


class ThrottledAuthView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "auth"


class RegisterView(ThrottledAuthView):
    def post(self, request):
        ser = RegisterSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = ser.save()
        return Response(auth_payload(user), status=status.HTTP_201_CREATED)


class LoginView(ThrottledAuthView):
    def post(self, request):
        ser = LoginSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = authenticate(request, username=ser.validated_data["email"].lower(), password=ser.validated_data["password"])
        if user is None:
            # authenticate() renvoie None aussi pour un compte désactivé : message volontairement générique
            return Response({"detail": "E-mail ou mot de passe incorrect."}, status=status.HTTP_401_UNAUTHORIZED)
        return Response(auth_payload(user))


class RefreshView(ThrottledAuthView):
    def post(self, request):
        try:
            claims = decode(request.data.get("refresh", ""), "refresh")
            user = User.objects.get(pk=int(claims["sub"]), is_active=True)
        except (jwt.PyJWTError, User.DoesNotExist, ValueError):
            return Response({"detail": "Jeton de rafraîchissement invalide."}, status=status.HTTP_401_UNAUTHORIZED)
        return Response(issue_tokens(user))


class GoogleAuthView(ThrottledAuthView):
    """Connexion / inscription Google : vérifie l'ID token OAuth 2.0 côté serveur."""

    def post(self, request):
        credential = request.data.get("credential", "")
        if not settings.GOOGLE_CLIENT_ID:
            return Response({"detail": "Google OAuth n'est pas configuré."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        try:
            from google.auth.transport import requests as g_requests
            from google.oauth2 import id_token

            info = id_token.verify_oauth2_token(credential, g_requests.Request(), settings.GOOGLE_CLIENT_ID)
        except Exception:
            return Response({"detail": "Jeton Google invalide."}, status=status.HTTP_401_UNAUTHORIZED)
        if not info.get("email_verified"):
            return Response({"detail": "Adresse Google non vérifiée."}, status=status.HTTP_400_BAD_REQUEST)

        email = info["email"].lower()
        with transaction.atomic():
            user = User.objects.filter(google_sub=info["sub"]).first() or User.objects.filter(email__iexact=email).first()
            if user is None:
                wanted = request.data.get("account_type") if request.data.get("account_type") in ("USER", "TEACHER") else "USER"
                user = User.objects.create_user(
                    role=wanted, onboarding_completed=wanted == "TEACHER",
                    email=email, first_name=info.get("given_name", "") or email.split("@")[0],
                    last_name=info.get("family_name", ""), google_sub=info["sub"], email_verified=True,
                )
            elif not user.google_sub:
                user.google_sub, user.email_verified = info["sub"], True
                user.save(update_fields=["google_sub", "email_verified"])
        if not user.is_active:
            return Response({"detail": "Compte désactivé."}, status=status.HTTP_403_FORBIDDEN)
        return Response(auth_payload(user))


class PasswordResetRequestView(ThrottledAuthView):
    def post(self, request):
        ser = PasswordResetRequestSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = User.objects.filter(email__iexact=ser.validated_data["email"], is_active=True).first()
        if user and user.has_usable_password():
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            link = f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}"
            send_mail("LearnTEA — Réinitialisation du mot de passe",
                      f"Pour choisir un nouveau mot de passe, ouvrez : {link}\nCe lien expire sous 3 jours.",
                      settings.DEFAULT_FROM_EMAIL, [user.email])
        # Réponse identique que le compte existe ou non (pas d'énumération d'e-mails).
        return Response({"detail": "Si un compte existe, un e-mail de réinitialisation a été envoyé."})


class PasswordResetConfirmView(ThrottledAuthView):
    def post(self, request):
        ser = PasswordResetConfirmSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data
        try:
            user = User.objects.get(pk=force_str(urlsafe_base64_decode(d["uid"])))
        except (User.DoesNotExist, ValueError, TypeError, OverflowError):
            user = None
        if user is None or not default_token_generator.check_token(user, d["token"]):
            return Response({"detail": "Lien invalide ou expiré."}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(d["password"])
        user.save(update_fields=["password"])
        return Response({"detail": "Mot de passe mis à jour."})


class MeView(generics.RetrieveUpdateDestroyAPIView):
    """Profil de l'utilisateur connecté : lecture, modification (nom, prénom, objectifs) et suppression du compte."""

    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user

    def destroy(self, request, *args, **kwargs):
        user = request.user
        if user.has_usable_password() and not user.check_password(request.data.get("password", "")):
            return Response({"detail": "Mot de passe incorrect."}, status=400)
        if user.role == Role.ADMIN and User.objects.filter(role=Role.ADMIN, is_active=True).count() <= 1:
            return Response({"detail": "Vous êtes le dernier administrateur : suppression impossible."}, status=400)
        user.delete()
        return Response(status=204)


class ChangePasswordView(APIView):
    def post(self, request):
        ser = ChangePasswordSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = request.user
        if user.has_usable_password() and not user.check_password(ser.validated_data["current_password"]):
            return Response({"current_password": "Mot de passe actuel incorrect."}, status=400)
        user.set_password(ser.validated_data["password"])
        user.save(update_fields=["password"])
        return Response({"detail": "Mot de passe modifié."})


class ChangeEmailView(APIView):
    def post(self, request):
        user = request.user
        email = str(request.data.get("email", "")).strip().lower()
        try:
            from django.core.validators import validate_email

            validate_email(email)
        except Exception:
            return Response({"email": "Adresse e-mail invalide."}, status=400)
        if user.has_usable_password() and not user.check_password(request.data.get("password", "")):
            return Response({"password": "Mot de passe incorrect."}, status=400)
        if User.objects.filter(email__iexact=email).exclude(pk=user.pk).exists():
            return Response({"email": "Cette adresse e-mail est déjà utilisée."}, status=400)
        user.email = email
        user.save(update_fields=["email"])
        return Response(UserSerializer(user).data)


class AvatarView(APIView):
    """Photo de profil : redimensionnée (192 px, JPEG) et stockée sous forme de data-URL."""

    parser_classes = [MultiPartParser]

    def post(self, request):
        f = request.FILES.get("avatar")
        if not f:
            return Response({"avatar": "Image requise."}, status=400)
        if f.size > 5 * 1024 * 1024:
            return Response({"avatar": "Image trop volumineuse (5 Mo max)."}, status=400)
        try:
            from PIL import Image, ImageOps

            img = ImageOps.fit(ImageOps.exif_transpose(Image.open(f)).convert("RGB"), (192, 192))
            buf = io.BytesIO()
            img.save(buf, "JPEG", quality=85)
        except Exception:
            return Response({"avatar": "Fichier image invalide."}, status=400)
        request.user.avatar = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()
        request.user.save(update_fields=["avatar"])
        return Response(UserSerializer(request.user).data)

    def delete(self, request):
        request.user.avatar = ""
        request.user.save(update_fields=["avatar"])
        return Response(UserSerializer(request.user).data)


class PreferencesView(APIView):
    """Formulaire de première connexion + modification ultérieure."""

    def get(self, request):
        return Response({"preferences": [{"domain": p.domain, "level": p.level} for p in request.user.domain_levels.all()]})

    def put(self, request):
        ser = PreferencesSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        with transaction.atomic():
            request.user.domain_levels.all().delete()
            LearnerDomainLevel.objects.bulk_create(
                [LearnerDomainLevel(user=request.user, **p) for p in ser.validated_data["preferences"]]
            )
            request.user.onboarding_completed = True
            request.user.save(update_fields=["onboarding_completed"])
        return Response(UserSerializer(request.user).data)


class TeacherRequestView(generics.ListCreateAPIView):
    serializer_class = TeacherRequestSerializer

    def get_queryset(self):
        return TeacherRequest.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        if self.request.user.role != Role.USER:
            from rest_framework.exceptions import ValidationError

            raise ValidationError("Vous avez déjà un rôle privilégié.")
        serializer.save(user=self.request.user)


# ---------------- Administration ----------------
class AdminUserListView(generics.ListCreateAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = AdminUserSerializer

    def get_queryset(self):
        qs = User.objects.all()
        q, role, active = (self.request.query_params.get(k) for k in ("search", "role", "active"))
        if q:
            qs = qs.filter(Q(email__icontains=q) | Q(first_name__icontains=q) | Q(last_name__icontains=q))
        if role:
            qs = qs.filter(role=role)
        if active in ("true", "false"):
            qs = qs.filter(is_active=(active == "true"))
        return qs

    def create(self, request, *args, **kwargs):
        # Création contrôlée de comptes TEACHER / ADMIN par un administrateur.
        data = request.data
        if not data.get("password"):
            return Response({"password": "Mot de passe requis."}, status=400)
        from django.contrib.auth.password_validation import validate_password

        validate_password(data["password"])
        ser = self.get_serializer(data=data)
        ser.is_valid(raise_exception=True)
        user = User.objects.create_user(password=data["password"], **{**ser.validated_data, "email_verified": True})
        return Response(self.get_serializer(user).data, status=201)


class AdminUserDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = AdminUserSerializer
    queryset = User.objects.all()

    def _guard_self(self, request):
        return self.get_object().pk == request.user.pk

    def update(self, request, *args, **kwargs):
        if self._guard_self(request) and (
            request.data.get("is_active") is False or request.data.get("role", Role.ADMIN) != Role.ADMIN
        ):
            return Response({"detail": "Vous ne pouvez pas vous rétrograder ou vous désactiver."}, status=400)
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        if self._guard_self(request):
            return Response({"detail": "Vous ne pouvez pas supprimer votre propre compte."}, status=400)
        return super().destroy(request, *args, **kwargs)


class AdminStatsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        counts = User.objects.aggregate(
            total=Count("id"),
            learners=Count("id", filter=Q(role=Role.USER)),
            teachers=Count("id", filter=Q(role=Role.TEACHER)),
            admins=Count("id", filter=Q(role=Role.ADMIN)),
            active=Count("id", filter=Q(is_active=True)),
        )
        return Response(counts)


class AdminTeacherRequestsView(generics.ListAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = TeacherRequestSerializer
    queryset = TeacherRequest.objects.select_related("user").order_by("-created_at")


class AdminTeacherRequestReviewView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        decision = request.data.get("decision")
        if decision not in ("APPROVED", "REJECTED"):
            return Response({"detail": "decision doit valoir APPROVED ou REJECTED."}, status=400)
        try:
            req = TeacherRequest.objects.select_related("user").get(pk=pk, status="PENDING")
        except TeacherRequest.DoesNotExist:
            return Response({"detail": "Demande introuvable."}, status=404)
        with transaction.atomic():
            req.status, req.reviewed_by, req.reviewed_at = decision, request.user, timezone.now()
            req.save()
            if decision == "APPROVED":
                req.user.role = Role.TEACHER
                req.user.save(update_fields=["role"])
        return Response(TeacherRequestSerializer(req).data)


# ---------------- Interne (service à service) ----------------
class InternalUsersView(APIView):
    """Résout des identifiants en noms (analytics / learning). Réservé aux services."""

    authentication_classes = []
    permission_classes = [IsInternalService]

    def get(self, request):
        ids = [int(i) for i in request.query_params.get("ids", "").split(",") if i.isdigit()]
        users = User.objects.filter(pk__in=ids)
        return Response([{"id": u.pk, "first_name": u.first_name, "last_name": u.last_name, "email": u.email} for u in users])
