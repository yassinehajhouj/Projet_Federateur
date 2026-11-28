import os

from django.conf import settings
from django.db import transaction
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from . import indexer, services
from .models import (
    Category, Certificate, Chapter, ChapterProgress, Course, CourseView, Document, DomainRef, Enrollment, LevelRef, Report,
    ensure_taxonomy,
)
from .permissions import IsAdminRole, IsInternalService, IsTeacherOrAdmin
from .serializers import (
    CategorySerializer, ChapterSerializer, CourseSerializer, DocumentSerializer, DomainSerializer, LevelSerializer,
    ReportSerializer,
)


def with_counts(qs):
    return qs.annotate(
        chapters_count=Count("chapters", distinct=True),
        enrolled_count=Count("enrollments", distinct=True),
    )


# ======================= Apprenant =======================
class MetaView(APIView):
    """Référentiels (domaines, niveaux, catégories) et enseignants ayant des cours publiés."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        ensure_taxonomy()
        include_all = request.query_params.get("all") == "1"
        domains = DomainRef.objects.all() if include_all else DomainRef.objects.filter(active=True)
        teachers = (Course.objects.filter(status=Course.Status.PUBLISHED).order_by("teacher_name")
                    .values_list("teacher_name", flat=True).distinct())
        return Response({
            "domains": [{"value": d.code, "label": d.label, "short": d.short_label, "active": d.active} for d in domains],
            "levels": [{"value": l.code, "label": l.label} for l in LevelRef.objects.all()],
            "categories": [{"id": c.id, "name": c.name} for c in Category.objects.all()],
            "teachers": list(teachers),
        })


class CatalogView(generics.ListAPIView):
    serializer_class = CourseSerializer

    def get_queryset(self):
        qs = with_counts(Course.objects.filter(status=Course.Status.PUBLISHED))
        p = self.request.query_params
        if p.get("domain"):
            qs = qs.filter(domain=p["domain"])
        if p.get("level"):
            qs = qs.filter(level=p["level"])
        if p.get("teacher"):
            qs = qs.filter(teacher_name__iexact=p["teacher"])
        if p.get("category"):
            qs = qs.filter(category_id=p["category"])
        if p.get("search"):
            s = p["search"]
            qs = qs.filter(Q(title__icontains=s) | Q(description__icontains=s) | Q(teacher_name__icontains=s)
                           | Q(keywords__icontains=s))
        return qs.order_by("-created_at")

    def list(self, request, *args, **kwargs):
        resp = super().list(request, *args, **kwargs)
        enrolled = set(Enrollment.objects.filter(user_id=request.user.id).values_list("course_id", flat=True))
        for item in resp.data:
            item["enrolled"] = item["id"] in enrolled
        return resp


def can_manage(user, course):
    return user.role == "ADMIN" or (user.role == "TEACHER" and course.teacher_id == user.id)


class CourseDetailView(APIView):
    def get(self, request, pk):
        course = get_object_or_404(with_counts(Course.objects.all()), pk=pk)
        manager = can_manage(request.user, course)
        if course.status != Course.Status.PUBLISHED and not manager:
            return Response({"detail": "Cours introuvable."}, status=404)
        data = CourseSerializer(course).data
        enrollment = Enrollment.objects.filter(user_id=request.user.id, course=course).first()
        if request.user.role == "USER":
            CourseView.objects.create(user_id=request.user.id, course=course)
        chapters = []
        rows = {r.chapter_id: r for r in services.ensure_progress(enrollment)} if enrollment else {}
        for ch in course.chapters.all():
            row = rows.get(ch.id)
            chapters.append({
                "id": ch.id, "order": ch.order, "title": ch.title,
                "status": row.status if row else ("UNLOCKED" if manager else "LOCKED"),
                "advanced_passed": bool(row and row.advanced_passed),
                "best_score": row.best_score if row else None,
                "attempts": row.attempts if row else 0,
                "documents": [d.original_name for d in ch.documents.all()],
            })
        data.update(
            chapters=chapters, enrolled=bool(enrollment),
            progress=services.progress_percent(enrollment) if enrollment else 0,
            completed=bool(enrollment and enrollment.completed_at), can_manage=manager,
            summary=services.build_summary(course),
        )
        return Response(data)


class CourseSummaryView(APIView):
    """Résumé généré automatiquement pour un cours publié (ou pour son gestionnaire)."""

    def get(self, request, pk):
        course = get_object_or_404(Course.objects.prefetch_related("chapters"), pk=pk)
        if course.status != Course.Status.PUBLISHED and not can_manage(request.user, course):
            return Response({"detail": "Cours introuvable."}, status=404)
        return Response({"summary": services.build_summary(course)})


class EnrollView(APIView):
    def post(self, request, pk):
        if request.user.role != "USER":
            raise PermissionDenied("Seuls les apprenants peuvent s'inscrire.")
        course = get_object_or_404(Course, pk=pk, status=Course.Status.PUBLISHED)
        if not course.chapters.exists():
            raise ValidationError("Ce cours n'a pas encore de chapitres.")
        enrollment = services.enroll(request.user.id, course)
        return Response({"enrollment_id": enrollment.id}, status=status.HTTP_201_CREATED)


class MyCoursesView(APIView):
    def get(self, request):
        out = []
        qs = Enrollment.objects.filter(user_id=request.user.id).select_related("course").order_by("-last_activity_at")
        for e in qs:
            c = e.course
            out.append({
                "course": {"id": c.id, "title": c.title, "domain": c.domain, "level": c.level, "teacher_name": c.teacher_name,
                           "image_url": c.image.url if c.image else None, "duration_minutes": c.duration_minutes},
                "progress": services.progress_percent(e), "completed": e.completed_at is not None,
                "enrolled_at": e.enrolled_at, "last_activity_at": e.last_activity_at,
                "certificate_code": str(e.certificate.code) if hasattr(e, "certificate") else None,
            })
        return Response(out)


class MySummaryView(APIView):
    def get(self, request):
        courses = MyCoursesView().get(request).data
        done = [c for c in courses if c["completed"]]
        overall = round(sum(c["progress"] for c in courses) / len(courses)) if courses else 0
        history = list(
            ChapterProgress.objects.filter(enrollment__user_id=request.user.id, validated_at__isnull=False)
            .select_related("chapter", "enrollment__course").order_by("-validated_at")[:10]
        )
        return Response({
            "followed": len(courses), "completed": len(done), "overall_progress": overall,
            "recent": courses[:4],
            "history": [{"type": "chapter_validated", "course": h.enrollment.course.title, "chapter": h.chapter.title,
                         "score": h.best_score, "at": h.validated_at} for h in history],
        })


def _enrollment_for(user, chapter):
    enrollment = Enrollment.objects.filter(user_id=user.id, course=chapter.course).first()
    if enrollment is None:
        raise PermissionDenied("Inscrivez-vous au cours pour accéder aux chapitres.")
    rows = {r.chapter_id: r for r in services.ensure_progress(enrollment)}
    return enrollment, rows[chapter.id]


class ChapterDetailView(APIView):
    def get(self, request, pk):
        chapter = get_object_or_404(Chapter.objects.select_related("course"), pk=pk)
        if can_manage(request.user, chapter.course):
            row = None
        else:
            enrollment, row = _enrollment_for(request.user, chapter)
            if row.status == ChapterProgress.Status.LOCKED:
                raise PermissionDenied("Chapitre verrouillé : validez le chapitre précédent.")
            if row.first_viewed_at is None:
                row.first_viewed_at = timezone.now()
                row.save(update_fields=["first_viewed_at"])
            enrollment.last_activity_at = timezone.now()
            enrollment.save(update_fields=["last_activity_at"])
        data = ChapterSerializer(chapter).data
        data.update(
            course_title=chapter.course.title,
            status=row.status if row else "UNLOCKED",
            documents=DocumentSerializer(chapter.documents.all(), many=True).data,
            total_chapters=chapter.course.chapters.count(),
        )
        return Response(data)


class ChapterCompleteView(APIView):
    """« J'ai terminé ce chapitre » : marque le chapitre comme lu, le front enchaîne sur le quiz."""

    def post(self, request, pk):
        chapter = get_object_or_404(Chapter.objects.select_related("course"), pk=pk)
        enrollment, row = _enrollment_for(request.user, chapter)
        if row.status == ChapterProgress.Status.LOCKED:
            raise PermissionDenied("Chapitre verrouillé.")
        if row.status == ChapterProgress.Status.UNLOCKED:
            row.status = ChapterProgress.Status.READ
        row.time_spent_seconds += max(0, min(int(request.data.get("time_spent_seconds", 0) or 0), 6 * 3600))
        row.save()
        return Response({"status": row.status})


class ChapterTimeView(APIView):
    def post(self, request, pk):
        chapter = get_object_or_404(Chapter.objects.select_related("course"), pk=pk)
        _, row = _enrollment_for(request.user, chapter)
        row.time_spent_seconds += max(0, min(int(request.data.get("seconds", 0) or 0), 600))
        row.save(update_fields=["time_spent_seconds"])
        return Response(status=204)


class CourseReportView(APIView):
    """Bilan final du cours."""

    def get(self, request, pk):
        enrollment = get_object_or_404(Enrollment, user_id=request.user.id, course_id=pk)
        rows = services.ensure_progress(enrollment)
        return Response({
            "course": enrollment.course.title, "completed": enrollment.completed_at is not None,
            "final_score": services.final_score(enrollment),
            "total_time_seconds": sum(r.time_spent_seconds for r in rows),
            "chapters": [{"id": r.chapter_id, "title": r.chapter.title, "best_score": r.best_score, "attempts": r.attempts,
                          "time_spent_seconds": r.time_spent_seconds, "advanced_passed": r.advanced_passed} for r in rows],
            "certificate_code": str(enrollment.certificate.code) if hasattr(enrollment, "certificate") else None,
        })


class MyCertificatesView(APIView):
    def get(self, request):
        certs = Certificate.objects.filter(enrollment__user_id=request.user.id).select_related("enrollment__course")
        return Response([{"code": str(c.code), "course": c.enrollment.course.title, "final_score": c.final_score,
                          "issued_at": c.issued_at} for c in certs])


class CertificateVerifyView(APIView):
    """Vérification publique d'un certificat par son code."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request, code):
        c = get_object_or_404(Certificate.objects.select_related("enrollment__course"), code=code)
        return Response({"valid": True, "course": c.enrollment.course.title, "final_score": c.final_score,
                         "issued_at": c.issued_at, "domain": c.enrollment.course.domain, "level": c.enrollment.course.level})


# ======================= Enseignant / Admin =======================
class ManageCourseListView(generics.ListCreateAPIView):
    permission_classes = [IsTeacherOrAdmin]
    serializer_class = CourseSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        qs = with_counts(Course.objects.all())
        if self.request.user.role == "TEACHER":
            qs = qs.filter(teacher_id=self.request.user.id)
        if self.request.query_params.get("status"):
            qs = qs.filter(status=self.request.query_params["status"])
        if self.request.query_params.get("search"):
            qs = qs.filter(title__icontains=self.request.query_params["search"])
        return qs.order_by("-updated_at")

    def perform_create(self, serializer):
        u = self.request.user
        name = serializer.validated_data.get("teacher_name") or u.email.split("@")[0]
        serializer.save(teacher_id=u.id, teacher_name=name, status=Course.Status.DRAFT)


class ManageCourseDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsTeacherOrAdmin]
    serializer_class = CourseSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        qs = with_counts(Course.objects.all())
        return qs.filter(teacher_id=self.request.user.id) if self.request.user.role == "TEACHER" else qs

    def retrieve(self, request, *args, **kwargs):
        course = self.get_object()
        data = self.get_serializer(course).data
        data["chapters"] = ChapterSerializer(course.chapters.all(), many=True).data
        data["documents"] = DocumentSerializer(course.documents.all(), many=True).data
        return Response(data)

    def perform_destroy(self, instance):
        cid = instance.pk
        instance.delete()
        indexer.purge_course(cid)


class CourseStatusView(APIView):
    """publish / unpublish / draft."""

    permission_classes = [IsTeacherOrAdmin]

    def post(self, request, pk, action):
        qs = Course.objects.filter(pk=pk)
        if request.user.role == "TEACHER":
            qs = qs.filter(teacher_id=request.user.id)
        course = get_object_or_404(qs)
        if action == "publish":
            if not course.chapters.exists():
                raise ValidationError("Ajoutez au moins un chapitre avant de publier.")
            needs_review = settings.REQUIRE_ADMIN_VALIDATION and request.user.role != "ADMIN"
            course.status = Course.Status.PENDING if needs_review else Course.Status.PUBLISHED
        elif action == "unpublish":
            course.status = Course.Status.UNPUBLISHED
        elif action == "draft":
            course.status = Course.Status.DRAFT
        elif action == "approve":
            if request.user.role != "ADMIN":
                raise PermissionDenied("Réservé aux administrateurs.")
            course.status = Course.Status.PUBLISHED
        elif action == "reject":
            if request.user.role != "ADMIN":
                raise PermissionDenied("Réservé aux administrateurs.")
            course.status = Course.Status.DRAFT
            course.review_note = str(request.data.get("note", "")).strip()[:1000]
            course.save(update_fields=["status", "review_note", "updated_at"])
            return Response({"status": course.status, "review_note": course.review_note})
        else:
            raise ValidationError("Action inconnue.")
        if course.status in (Course.Status.PUBLISHED, Course.Status.PENDING):
            course.review_note = ""
        course.save(update_fields=["status", "review_note", "updated_at"])
        return Response({"status": course.status})


def _owned_course(user, course_id):
    qs = Course.objects.filter(pk=course_id)
    if user.role == "TEACHER":
        qs = qs.filter(teacher_id=user.id)
    return get_object_or_404(qs)


class ChapterCreateView(generics.CreateAPIView):
    permission_classes = [IsTeacherOrAdmin]
    serializer_class = ChapterSerializer

    def perform_create(self, serializer):
        course = _owned_course(self.request.user, self.kwargs["course_id"])
        last = course.chapters.order_by("-order").first()
        order = serializer.validated_data.get("order") or ((last.order + 1) if last else 1)
        serializer.save(course=course, order=order)


class ChapterManageView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsTeacherOrAdmin]
    serializer_class = ChapterSerializer

    def get_queryset(self):
        qs = Chapter.objects.all()
        return qs.filter(course__teacher_id=self.request.user.id) if self.request.user.role == "TEACHER" else qs


class DocumentUploadView(APIView):
    permission_classes = [IsTeacherOrAdmin]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, course_id):
        course = _owned_course(request.user, course_id)
        f = request.FILES.get("file")
        if not f:
            raise ValidationError({"file": "Fichier requis."})
        ext = os.path.splitext(f.name)[1].lower()
        file_type = settings.ALLOWED_UPLOAD_EXTENSIONS.get(ext)
        if not file_type:
            raise ValidationError({"file": "Formats acceptés : PDF, DOCX, PPTX, TXT."})
        if f.size > settings.MAX_UPLOAD_BYTES:
            raise ValidationError({"file": "Fichier trop volumineux (20 Mo max)."})
        chapter = None
        if request.data.get("chapter"):
            chapter = get_object_or_404(Chapter, pk=request.data["chapter"], course=course)
        doc = Document.objects.create(
            course=course, chapter=chapter, file=f, original_name=os.path.basename(f.name), file_type=file_type)
        transaction.on_commit(lambda: indexer.schedule_index(doc.pk))
        return Response(DocumentSerializer(doc).data, status=status.HTTP_201_CREATED)


class DocumentDeleteView(APIView):
    permission_classes = [IsTeacherOrAdmin]

    def delete(self, request, pk):
        qs = Document.objects.filter(pk=pk)
        if request.user.role == "TEACHER":
            qs = qs.filter(course__teacher_id=request.user.id)
        doc = get_object_or_404(qs)
        course_id, doc_id = doc.course_id, doc.pk
        doc.file.delete(save=False)
        doc.delete()
        indexer.purge_document(course_id, doc_id)
        return Response(status=204)


class DocumentReindexView(APIView):
    permission_classes = [IsTeacherOrAdmin]

    def post(self, request, pk):
        qs = Document.objects.filter(pk=pk)
        if request.user.role == "TEACHER":
            qs = qs.filter(course__teacher_id=request.user.id)
        doc = get_object_or_404(qs)
        doc.index_status = Document.IndexStatus.PENDING
        doc.save(update_fields=["index_status"])
        indexer.schedule_index(doc.pk)
        return Response(DocumentSerializer(doc).data)


class AdminStatsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        c = Course.objects.aggregate(
            total=Count("id"),
            published=Count("id", filter=Q(status="PUBLISHED")),
            pending=Count("id", filter=Q(status="PENDING")),
            drafts=Count("id", filter=Q(status="DRAFT")),
        )
        e = Enrollment.objects.aggregate(enrollments=Count("id"), completed=Count("id", filter=Q(completed_at__isnull=False)))
        return Response({"courses": c, **e, "certificates": Certificate.objects.count(),
                         "reports_open": Report.objects.filter(status="OPEN").count()})


# ======================= Signalements =======================
class CourseReportCreateView(APIView):
    """Un apprenant signale un cours (contenu incorrect, inapproprié, droits d'auteur…)."""

    def post(self, request, pk):
        if request.user.role != "USER":
            raise PermissionDenied("Seuls les apprenants peuvent signaler un cours.")
        course = get_object_or_404(Course, pk=pk, status=Course.Status.PUBLISHED)
        reason = request.data.get("reason")
        if reason not in Report.Reason.values:
            raise ValidationError({"reason": "Motif invalide."})
        if Report.objects.filter(course=course, reporter_id=request.user.id, status="OPEN").exists():
            raise ValidationError("Vous avez déjà un signalement en cours pour ce cours.")
        r = Report.objects.create(course=course, reporter_id=request.user.id, reason=reason,
                                  message=str(request.data.get("message", ""))[:2000])
        return Response(ReportSerializer(r).data, status=201)


class AdminReportListView(generics.ListAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = ReportSerializer

    def get_queryset(self):
        qs = Report.objects.select_related("course")
        if self.request.query_params.get("status"):
            qs = qs.filter(status=self.request.query_params["status"])
        return qs


class AdminReportDetailView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, pk):
        r = get_object_or_404(Report.objects.select_related("course"), pk=pk)
        st = request.data.get("status")
        if st not in ("RESOLVED", "DISMISSED", "OPEN"):
            raise ValidationError({"status": "Statut invalide."})
        r.status, r.admin_note = st, str(request.data.get("admin_note", r.admin_note))[:1000]
        r.handled_at = timezone.now() if st != "OPEN" else None
        r.save()
        if request.data.get("unpublish_course") and r.course.status == Course.Status.PUBLISHED:
            r.course.status = Course.Status.UNPUBLISHED
            r.course.save(update_fields=["status", "updated_at"])
        return Response(ReportSerializer(r).data)


# ======================= Référentiels (admin) =======================
class DomainViewSet(generics.ListCreateAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = DomainSerializer

    def get_queryset(self):
        ensure_taxonomy()
        return DomainRef.objects.all()


class DomainDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = DomainSerializer
    queryset = DomainRef.objects.all()

    def perform_destroy(self, instance):
        if Course.objects.filter(domain=instance.code).exists():
            raise ValidationError("Ce domaine est utilisé par des cours : désactivez-le plutôt que de le supprimer.")
        instance.delete()


class LevelListView(generics.ListAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = LevelSerializer

    def get_queryset(self):
        ensure_taxonomy()
        return LevelRef.objects.all()


class LevelDetailView(generics.RetrieveUpdateAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = LevelSerializer
    queryset = LevelRef.objects.all()


class CategoryListView(generics.ListCreateAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = CategorySerializer
    queryset = Category.objects.all()


class CategoryDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = CategorySerializer
    queryset = Category.objects.all()


# ======================= Interne (service à service) =======================
class InternalChapterView(APIView):
    authentication_classes = []
    permission_classes = [IsInternalService]

    def get(self, request, pk):
        ch = get_object_or_404(Chapter.objects.select_related("course"), pk=pk)
        c = ch.course
        return Response({
            "id": ch.id, "order": ch.order, "title": ch.title,
            "content": "\n\n".join(t for t in (ch.content, ch.examples, ch.exercises) if t.strip()),
            "course": {"id": c.id, "title": c.title, "domain": c.domain, "level": c.level, "teacher_id": c.teacher_id},
        })


class InternalAccessView(APIView):
    """Droits d'un utilisateur sur un cours (utilisé par le service IA avant tout RAG)."""

    authentication_classes = []
    permission_classes = [IsInternalService]

    def get(self, request):
        try:
            user_id, course_id = int(request.query_params["user_id"]), int(request.query_params["course_id"])
        except (KeyError, ValueError):
            raise ValidationError("user_id et course_id requis.")
        course = Course.objects.filter(pk=course_id).first()
        if course is None:
            return Response({"exists": False, "allowed": False})
        enrolled = Enrollment.objects.filter(user_id=user_id, course=course).exists()
        return Response({"exists": True, "allowed": enrolled, "owner": course.teacher_id == user_id, "title": course.title,
                         "published": course.status == Course.Status.PUBLISHED})


class InternalCourseMaterialView(APIView):
    """Contenu textuel d'un cours (description, objectifs, chapitres) : contexte de repli du chatbot."""

    authentication_classes = []
    permission_classes = [IsInternalService]

    def get(self, request, pk):
        course = get_object_or_404(Course.objects.prefetch_related("chapters"), pk=pk)
        return Response({"title": course.title, "description": course.description, "objectives": course.objectives,
                         "chapters": [{"id": c.id, "order": c.order, "title": c.title, "content": c.content,
                                       "examples": c.examples, "exercises": c.exercises} for c in course.chapters.all()]})


class InternalProgressView(APIView):
    """Le service quiz notifie ici le résultat d'une tentative."""

    authentication_classes = []
    permission_classes = [IsInternalService]

    def post(self, request):
        d = request.data
        chapter = get_object_or_404(Chapter.objects.select_related("course"), pk=d.get("chapter_id"))
        result = services.apply_quiz_result(
            int(d["user_id"]), chapter, d.get("kind", "STANDARD"), int(d["score"]), d.get("duration_seconds", 0))
        return Response(result or {"detail": "Aucune inscription active."}, status=200 if result else 202)


class InternalChapterAccessView(APIView):
    """Vérifie qu'un apprenant peut passer un quiz sur ce chapitre (déverrouillé et lu)."""

    authentication_classes = []
    permission_classes = [IsInternalService]

    def get(self, request, pk):
        chapter = get_object_or_404(Chapter.objects.select_related("course"), pk=pk)
        enrollment = Enrollment.objects.filter(user_id=request.query_params.get("user_id"), course=chapter.course).first()
        if not enrollment:
            return Response({"allowed": False, "reason": "not_enrolled"})
        row = {r.chapter_id: r for r in services.ensure_progress(enrollment)}[chapter.id]
        allowed = row.status in (ChapterProgress.Status.READ, ChapterProgress.Status.VALIDATED)
        return Response({"allowed": allowed, "status": row.status, "course_id": chapter.course_id,
                         "reason": None if allowed else "chapter_not_read"})
