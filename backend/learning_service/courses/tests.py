from datetime import datetime, timedelta, timezone

import jwt
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework.test import APITestCase

from .models import Course

SECRET = "test-secret-test-secret-test-secret-00"


def token(uid, role):
    now = datetime.now(timezone.utc)
    return jwt.encode({"sub": str(uid), "email": f"u{uid}@x.com", "role": role, "type": "access",
                       "iat": now, "exp": now + timedelta(minutes=5)}, SECRET, algorithm="HS256")


@override_settings(JWT_SECRET=SECRET, INTERNAL_TOKEN="internal", REQUIRE_ADMIN_VALIDATION=False)
class LearningFlowTests(APITestCase):
    def as_user(self, uid, role):
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + token(uid, role))

    def internal(self):
        self.client.credentials(HTTP_X_INTERNAL_TOKEN="internal")

    def make_course(self, n_chapters=2):
        self.as_user(10, "TEACHER")
        r = self.client.post("/api/learning/manage/courses/", {
            "title": "Linux", "description": "d", "domain": "NETWORK", "level": "BEGINNER",
            "keywords": "linux, shell", "duration_minutes": 60, "teacher_name": "Prof"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        cid = r.data["id"]
        chapters = []
        for i in range(n_chapters):
            c = self.client.post(f"/api/learning/manage/courses/{cid}/chapters/", {"title": f"Ch{i+1}", "content": "texte"}, format="json")
            self.assertEqual(c.status_code, 201, c.data)
            chapters.append(c.data["id"])
        self.assertEqual(self.client.post(f"/api/learning/manage/courses/{cid}/publish/").data["status"], "PUBLISHED")
        return cid, chapters

    def test_teacher_isolation_and_roles(self):
        cid, _ = self.make_course()
        self.as_user(11, "TEACHER")  # autre enseignant
        self.assertEqual(self.client.get(f"/api/learning/manage/courses/{cid}/").status_code, 404)
        self.assertEqual(self.client.delete(f"/api/learning/manage/courses/{cid}/").status_code, 404)
        self.as_user(5, "USER")
        self.assertEqual(self.client.get("/api/learning/manage/courses/").status_code, 403)
        self.as_user(1, "ADMIN")
        self.assertEqual(self.client.get(f"/api/learning/manage/courses/{cid}/").status_code, 200)

    def test_catalog_hides_drafts_and_filters(self):
        cid, _ = self.make_course()
        self.as_user(10, "TEACHER")
        self.client.post("/api/learning/manage/courses/", {
            "title": "Brouillon", "description": "d", "domain": "DATA", "level": "ADVANCED"}, format="json")
        self.as_user(5, "USER")
        res = self.client.get("/api/learning/courses/").data
        self.assertEqual([c["title"] for c in res], ["Linux"])
        self.assertEqual(len(self.client.get("/api/learning/courses/?domain=DATA").data), 0)
        self.assertEqual(len(self.client.get("/api/learning/courses/?search=shell").data), 1)

    def test_adaptive_progression_and_certificate(self):
        cid, (c1, c2) = self.make_course()
        self.as_user(5, "USER")
        self.assertEqual(self.client.post(f"/api/learning/courses/{cid}/enroll/").status_code, 201)
        # chapitre 2 verrouillé
        self.assertEqual(self.client.get(f"/api/learning/chapters/{c2}/").status_code, 403)
        self.assertEqual(self.client.get(f"/api/learning/chapters/{c1}/").status_code, 200)
        self.assertEqual(self.client.post(f"/api/learning/chapters/{c1}/complete/", {"time_spent_seconds": 30}, format="json").data["status"], "READ")

        def report(chapter, kind, score):
            self.internal()
            return self.client.post("/api/learning/internal/progress/", {
                "user_id": 5, "chapter_id": chapter, "kind": kind, "score": score}, format="json")

        # Faible : pas de validation
        r = report(c1, "STANDARD", 2)
        self.assertEqual(r.data["chapter_status"], "READ")
        # Excellent : validé mais chapitre suivant toujours verrouillé tant que le quiz avancé n'est pas réussi
        r = report(c1, "STANDARD", 8)
        self.assertEqual(r.data["chapter_status"], "VALIDATED")
        self.assertFalse(r.data["advanced_passed"])
        self.as_user(5, "USER")
        self.assertEqual(self.client.get(f"/api/learning/chapters/{c2}/").status_code, 403)
        # Quiz avancé raté puis réussi
        report(c1, "ADVANCED", 5)
        self.as_user(5, "USER")
        self.assertEqual(self.client.get(f"/api/learning/chapters/{c2}/").status_code, 403)
        self.assertTrue(report(c1, "ADVANCED", 9).data["next_unlocked"])
        self.as_user(5, "USER")
        self.assertEqual(self.client.get(f"/api/learning/chapters/{c2}/").status_code, 200)
        self.client.post(f"/api/learning/chapters/{c2}/complete/")
        report(c2, "STANDARD", 7)
        done = report(c2, "ADVANCED", 10)
        self.assertTrue(done.data["course_completed"])
        self.assertIsNotNone(done.data["certificate_code"])
        self.as_user(5, "USER")
        rep = self.client.get(f"/api/learning/courses/{cid}/report/").data
        self.assertTrue(rep["completed"])
        self.assertEqual(rep["final_score"], 7.5)  # moyenne des meilleurs scores (8 et 7)
        self.client.credentials()
        verify = self.client.get(f"/api/learning/certificates/verify/{done.data['certificate_code']}/")
        self.assertTrue(verify.data["valid"])

    def test_document_upload_validation(self):
        cid, _ = self.make_course()
        self.as_user(10, "TEACHER")
        bad = SimpleUploadedFile("evil.exe", b"MZ")
        self.assertEqual(self.client.post(f"/api/learning/manage/courses/{cid}/documents/", {"file": bad}, format="multipart").status_code, 400)

    def test_internal_endpoints_require_token(self):
        cid, (c1, _) = self.make_course()
        self.client.credentials()
        self.assertIn(self.client.get(f"/api/learning/internal/chapters/{c1}/").status_code, (401, 403))
        self.as_user(5, "USER")
        self.assertIn(self.client.get(f"/api/learning/internal/chapters/{c1}/").status_code, (401, 403))
        self.internal()
        self.assertEqual(self.client.get(f"/api/learning/internal/chapters/{c1}/").data["course"]["id"], cid)
        access = self.client.get(f"/api/learning/internal/access/?user_id=5&course_id={cid}").data
        self.assertFalse(access["allowed"])


@override_settings(JWT_SECRET=SECRET, INTERNAL_TOKEN="internal", REQUIRE_ADMIN_VALIDATION=True)
class AdminFeaturesTests(APITestCase):
    """Validation des cours, référentiels, signalements, filtres du catalogue."""

    as_user = LearningFlowTests.as_user
    internal = LearningFlowTests.internal

    def draft_course(self, **extra):
        self.as_user(10, "TEACHER")
        r = self.client.post("/api/learning/manage/courses/", {
            "title": "Réseaux 101", "description": "d", "domain": "NETWORK", "level": "BEGINNER", "teacher_name": "Prof Z", **extra}, format="json")
        cid = r.data["id"]
        self.client.post(f"/api/learning/manage/courses/{cid}/chapters/", {"title": "Ch1", "content": "x", "examples": "ex", "exercises": "exo"}, format="json")
        return cid

    def test_publish_needs_admin_then_reject_with_note(self):
        cid = self.draft_course()
        self.assertEqual(self.client.post(f"/api/learning/manage/courses/{cid}/publish/").data["status"], "PENDING")
        self.assertEqual(self.client.post(f"/api/learning/manage/courses/{cid}/approve/").status_code, 403)
        self.as_user(1, "ADMIN")
        r = self.client.post(f"/api/learning/manage/courses/{cid}/reject/", {"note": "Ajoutez des objectifs"}, format="json")
        self.assertEqual((r.data["status"], r.data["review_note"]), ("DRAFT", "Ajoutez des objectifs"))
        self.as_user(10, "TEACHER")
        self.client.post(f"/api/learning/manage/courses/{cid}/publish/")
        self.as_user(1, "ADMIN")
        self.assertEqual(self.client.post(f"/api/learning/manage/courses/{cid}/approve/").data["status"], "PUBLISHED")
        self.assertEqual(self.client.get(f"/api/learning/manage/courses/{cid}/").data["review_note"], "")

    def test_domain_management_and_validation(self):
        self.as_user(10, "TEACHER")
        self.assertEqual(self.client.get("/api/learning/admin/domains/").status_code, 403)
        self.as_user(1, "ADMIN")
        r = self.client.post("/api/learning/admin/domains/", {"code": "AI", "label": "Intelligence artificielle", "short_label": "IA"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(self.client.post("/api/learning/admin/domains/", {"code": "bad code", "label": "x", "short_label": "x"}, format="json").status_code, 400)
        self.as_user(10, "TEACHER")
        ok = self.client.post("/api/learning/manage/courses/", {"title": "IA", "description": "d", "domain": "AI", "level": "BEGINNER"}, format="json")
        self.assertEqual(ok.status_code, 201, ok.data)
        self.as_user(1, "ADMIN")
        self.client.patch(f"/api/learning/admin/domains/{r.data['id']}/", {"active": False}, format="json")
        self.as_user(10, "TEACHER")
        self.assertEqual(self.client.post("/api/learning/manage/courses/", {"title": "IA2", "description": "d", "domain": "AI", "level": "BEGINNER"}, format="json").status_code, 400)
        self.as_user(1, "ADMIN")
        self.assertEqual(self.client.delete(f"/api/learning/admin/domains/{r.data['id']}/").status_code, 400)  # utilisé par un cours

    def test_categories_levels_and_catalog_teacher_filter(self):
        self.as_user(1, "ADMIN")
        cat = self.client.post("/api/learning/admin/categories/", {"name": "Systèmes"}, format="json")
        self.assertEqual(cat.status_code, 201)
        lv = self.client.get("/api/learning/admin/levels/").data
        self.client.patch(f"/api/learning/admin/levels/{lv[0]['id']}/", {"label": "Initiation"}, format="json")
        cid = self.draft_course(category=cat.data["id"])
        self.client.post(f"/api/learning/manage/courses/{cid}/publish/")
        self.as_user(1, "ADMIN")
        self.client.post(f"/api/learning/manage/courses/{cid}/approve/")
        self.client.credentials()
        meta = self.client.get("/api/learning/meta/").data
        self.assertEqual(meta["levels"][0]["label"], "Initiation")
        self.assertIn("Prof Z", meta["teachers"])
        self.as_user(5, "USER")
        self.assertEqual(len(self.client.get("/api/learning/courses/?teacher=Prof Z").data), 1)
        self.assertEqual(len(self.client.get("/api/learning/courses/?teacher=Autre").data), 0)
        self.assertEqual(len(self.client.get(f"/api/learning/courses/?category={cat.data['id']}").data), 1)

    def test_reports_flow(self):
        cid = self.draft_course()
        self.client.post(f"/api/learning/manage/courses/{cid}/publish/")
        self.as_user(1, "ADMIN")
        self.client.post(f"/api/learning/manage/courses/{cid}/approve/")
        self.as_user(5, "USER")
        self.assertEqual(self.client.post(f"/api/learning/courses/{cid}/reports/", {"reason": "nope"}, format="json").status_code, 400)
        r = self.client.post(f"/api/learning/courses/{cid}/reports/", {"reason": "INCORRECT", "message": "Erreur au chapitre 1"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(self.client.post(f"/api/learning/courses/{cid}/reports/", {"reason": "OTHER"}, format="json").status_code, 400)  # doublon ouvert
        self.assertEqual(self.client.get("/api/learning/admin/reports/").status_code, 403)
        self.as_user(1, "ADMIN")
        self.assertEqual(len(self.client.get("/api/learning/admin/reports/?status=OPEN").data), 1)
        done = self.client.patch(f"/api/learning/admin/reports/{r.data['id']}/", {"status": "RESOLVED", "admin_note": "corrigé", "unpublish_course": True}, format="json")
        self.assertEqual(done.data["status"], "RESOLVED")
        self.assertEqual(Course.objects.get(pk=cid).status, "UNPUBLISHED")

    def test_chapter_examples_exercises_reach_ai_material(self):
        cid = self.draft_course()
        ch = Course.objects.get(pk=cid).chapters.first()
        self.internal()
        content = self.client.get(f"/api/learning/internal/chapters/{ch.id}/").data["content"]
        self.assertIn("ex", content)
        self.assertIn("exo", content)
