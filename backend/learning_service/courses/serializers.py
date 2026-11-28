from rest_framework import serializers

from .models import Category, Chapter, Course, Document, DomainRef, LevelRef, Report, ensure_taxonomy


class KeywordsField(serializers.Field):
    """Accepte une liste ou une chaîne séparée par des virgules (formulaire multipart)."""

    def to_internal_value(self, data):
        if isinstance(data, str):
            data = data.split(",")
        if not isinstance(data, list):
            raise serializers.ValidationError("Liste de mots-clés attendue.")
        return [str(k).strip() for k in data if str(k).strip()][:20]

    def to_representation(self, value):
        return value or []


class CourseSerializer(serializers.ModelSerializer):
    keywords = KeywordsField(required=False)
    chapters_count = serializers.IntegerField(read_only=True)
    enrolled_count = serializers.IntegerField(read_only=True, required=False)
    image_url = serializers.SerializerMethodField()
    category_name = serializers.CharField(source="category.name", read_only=True, default=None)

    class Meta:
        model = Course
        fields = [
            "id", "teacher_id", "teacher_name", "title", "description", "objectives", "domain", "level",
            "keywords", "image", "image_url", "duration_minutes", "status", "created_at", "updated_at",
            "chapters_count", "enrolled_count", "category", "category_name", "review_note",
        ]
        read_only_fields = ["id", "teacher_id", "status", "created_at", "updated_at", "review_note"]
        extra_kwargs = {"image": {"write_only": True, "required": False}, "teacher_name": {"required": False}}

    def get_image_url(self, obj):
        return obj.image.url if obj.image else None

    def validate_domain(self, v):
        ensure_taxonomy()
        if not DomainRef.objects.filter(code=v, active=True).exists():
            raise serializers.ValidationError("Domaine inconnu ou désactivé.")
        return v

    def validate_level(self, v):
        ensure_taxonomy()
        if not LevelRef.objects.filter(code=v).exists():
            raise serializers.ValidationError("Niveau inconnu.")
        return v

    def validate_image(self, f):
        if f and f.size > 5 * 1024 * 1024:
            raise serializers.ValidationError("Image trop volumineuse (5 Mo max).")
        return f


class ChapterSerializer(serializers.ModelSerializer):
    class Meta:
        model = Chapter
        fields = ["id", "course", "order", "title", "content", "examples", "exercises"]
        read_only_fields = ["id", "course"]
        extra_kwargs = {"order": {"required": False}}


class DocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Document
        fields = ["id", "course", "chapter", "original_name", "file_type", "index_status", "chunk_count", "uploaded_at"]
        read_only_fields = fields


class DomainSerializer(serializers.ModelSerializer):
    courses_count = serializers.SerializerMethodField()

    class Meta:
        model = DomainRef
        fields = ["id", "code", "label", "short_label", "active", "courses_count"]

    def get_courses_count(self, obj):
        return Course.objects.filter(domain=obj.code).count()

    def validate_code(self, v):
        import re

        v = v.strip().upper()
        if not re.fullmatch(r"[A-Z][A-Z0-9_]{1,9}", v):
            raise serializers.ValidationError("2 à 10 caractères : lettres majuscules, chiffres ou _.")
        if self.instance and self.instance.code != v:
            raise serializers.ValidationError("Le code d'un domaine ne peut pas être modifié.")
        return v


class LevelSerializer(serializers.ModelSerializer):
    class Meta:
        model = LevelRef
        fields = ["id", "code", "label", "rank"]
        read_only_fields = ["id", "code", "rank"]


class CategorySerializer(serializers.ModelSerializer):
    courses_count = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ["id", "name", "description", "courses_count"]

    def get_courses_count(self, obj):
        return obj.courses.count()


class ReportSerializer(serializers.ModelSerializer):
    course_title = serializers.CharField(source="course.title", read_only=True)
    teacher_name = serializers.CharField(source="course.teacher_name", read_only=True)

    class Meta:
        model = Report
        fields = ["id", "course", "course_title", "teacher_name", "reporter_id", "reason", "message", "status", "admin_note", "created_at", "handled_at"]
        read_only_fields = ["id", "course", "reporter_id", "created_at", "handled_at"]
