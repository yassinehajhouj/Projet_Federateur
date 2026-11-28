import re

from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import Domain, LearnerDomainLevel, Level, Role, TeacherRequest, User


class DomainLevelSerializer(serializers.ModelSerializer):
    class Meta:
        model = LearnerDomainLevel
        fields = ["domain", "level"]


class UserSerializer(serializers.ModelSerializer):
    domain_levels = DomainLevelSerializer(many=True, read_only=True)
    has_password = serializers.SerializerMethodField()

    def get_has_password(self, obj):
        return obj.has_usable_password()

    class Meta:
        model = User
        fields = [
            "id", "email", "first_name", "last_name", "role", "is_active",
            "email_verified", "onboarding_completed", "date_joined", "domain_levels", "avatar", "goals",
            "has_password",
        ]
        read_only_fields = ["id", "email", "role", "is_active", "email_verified", "onboarding_completed", "date_joined", "avatar", "has_password"]


class RegisterSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    password_confirm = serializers.CharField(write_only=True)
    account_type = serializers.ChoiceField(choices=["USER", "TEACHER"], required=False, default="USER")

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Cette adresse e-mail est déjà utilisée.")
        return value

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError({"password_confirm": "Les mots de passe ne correspondent pas."})
        validate_password(attrs["password"])
        return attrs

    def create(self, data):
        # L'inscription publique crée un apprenant ou un enseignant, jamais un administrateur.
        # Les cours d'un enseignant restent soumis à la validation d'un administrateur avant publication.
        return User.objects.create_user(
            email=data["email"], password=data["password"],
            first_name=data["first_name"], last_name=data["last_name"], role=data.get("account_type", "USER"),
            onboarding_completed=data.get("account_type") == "TEACHER",
        )


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField()


class PreferencesSerializer(serializers.Serializer):
    preferences = serializers.ListField(
        child=serializers.DictField(), min_length=1, max_length=30
    )

    def validate_preferences(self, items):
        seen = set()
        for it in items:
            if not re.fullmatch(r"[A-Z][A-Z0-9_]{1,9}", str(it.get("domain", ""))) or it.get("level") not in Level.values:
                raise serializers.ValidationError("Domaine ou niveau invalide.")
            if it["domain"] in seen:
                raise serializers.ValidationError("Domaine en double.")
            seen.add(it["domain"])
        return items


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    password = serializers.CharField()
    password_confirm = serializers.CharField()

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError({"password_confirm": "Les mots de passe ne correspondent pas."})
        validate_password(attrs["password"])
        return attrs


class AdminUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "id", "email", "first_name", "last_name", "role", "is_active",
            "email_verified", "onboarding_completed", "date_joined", "last_login", "goals",
        ]
        read_only_fields = ["id", "date_joined", "last_login", "onboarding_completed"]


class TeacherRequestSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source="user.email", read_only=True)
    user_name = serializers.SerializerMethodField()

    class Meta:
        model = TeacherRequest
        fields = ["id", "user", "user_email", "user_name", "motivation", "status", "created_at", "reviewed_at"]
        read_only_fields = ["id", "user", "status", "created_at", "reviewed_at"]

    def get_user_name(self, obj):
        return f"{obj.user.first_name} {obj.user.last_name}"


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField()
    password = serializers.CharField()
    password_confirm = serializers.CharField()

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError({"password_confirm": "Les mots de passe ne correspondent pas."})
        validate_password(attrs["password"])
        return attrs
