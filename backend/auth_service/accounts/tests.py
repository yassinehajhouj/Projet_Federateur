from django.core import mail
from rest_framework.test import APITestCase

from .models import Role, User

STRONG = "Str0ng!Pass"


class AuthFlowTests(APITestCase):
    def register(self, email="a@b.com", password=STRONG, confirm=None):
        return self.client.post("/api/auth/register/", {
            "first_name": "Ada", "last_name": "L", "email": email,
            "password": password, "password_confirm": confirm or password}, format="json")

    def test_register_creates_user_role_only(self):
        r = self.register()
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["user"]["role"], "USER")
        self.assertIn("access", r.data)

    def test_register_cannot_escalate_role(self):
        r = self.client.post("/api/auth/register/", {
            "first_name": "E", "last_name": "V", "email": "e@v.com", "role": "ADMIN",
            "password": STRONG, "password_confirm": STRONG}, format="json")
        self.assertEqual(r.data["user"]["role"], "USER")

    def test_password_rules_and_duplicates(self):
        self.assertEqual(self.register(password="weak").status_code, 400)
        self.assertEqual(self.register(password="NoSpecial1a").status_code, 400)
        self.assertEqual(self.register(confirm="Other!Pass1").status_code, 400)
        self.assertEqual(self.register().status_code, 201)
        self.assertEqual(self.register(email="A@B.com").status_code, 400)

    def test_login_me_refresh(self):
        self.register()
        r = self.client.post("/api/auth/login/", {"email": "a@b.com", "password": STRONG}, format="json")
        self.assertEqual(r.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["access"])
        self.assertEqual(self.client.get("/api/auth/me/").data["email"], "a@b.com")
        self.client.credentials()
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)
        # un refresh token n'est pas accepté comme access token
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["refresh"])
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)
        self.client.credentials()
        self.assertEqual(self.client.post("/api/auth/refresh/", {"refresh": r.data["refresh"]}, format="json").status_code, 200)

    def test_bad_login(self):
        self.register()
        r = self.client.post("/api/auth/login/", {"email": "a@b.com", "password": "nope"}, format="json")
        self.assertEqual(r.status_code, 401)

    def test_preferences_onboarding(self):
        tok = self.register().data["access"]
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + tok)
        r = self.client.put("/api/auth/me/preferences/", {"preferences": [
            {"domain": "DATA", "level": "BEGINNER"}, {"domain": "NETWORK", "level": "ADVANCED"}]}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.data["onboarding_completed"])
        self.assertEqual(len(r.data["domain_levels"]), 2)
        bad = self.client.put("/api/auth/me/preferences/", {"preferences": [{"domain": "X", "level": "BEGINNER"}]}, format="json")
        self.assertEqual(bad.status_code, 400)

    def test_password_reset(self):
        self.register()
        self.client.post("/api/auth/password-reset/", {"email": "a@b.com"}, format="json")
        self.assertEqual(len(mail.outbox), 1)
        import re
        uid, token = re.search(r"uid=([^&]+)&token=(\S+)", mail.outbox[0].body).groups()
        r = self.client.post("/api/auth/password-reset/confirm/", {
            "uid": uid, "token": token, "password": "New!Passw0rd", "password_confirm": "New!Passw0rd"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.client.post("/api/auth/login/", {"email": "a@b.com", "password": "New!Passw0rd"}, format="json").status_code, 200)
        # e-mail inconnu : même réponse, aucun mail
        self.client.post("/api/auth/password-reset/", {"email": "zz@zz.com"}, format="json")
        self.assertEqual(len(mail.outbox), 1)

    def test_admin_permissions_and_role_management(self):
        admin = User.objects.create_superuser("root@x.com", STRONG, first_name="R", last_name="T")
        self.assertEqual(admin.role, Role.ADMIN)
        user_tok = self.register().data["access"]
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + user_tok)
        self.assertEqual(self.client.get("/api/auth/admin/users/").status_code, 403)
        login = self.client.post("/api/auth/login/", {"email": "root@x.com", "password": STRONG}, format="json")
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + login.data["access"])
        users = self.client.get("/api/auth/admin/users/?search=a@b").data
        uid = (users["results"] if isinstance(users, dict) else users)[0]["id"]
        r = self.client.patch(f"/api/auth/admin/users/{uid}/", {"role": "TEACHER", "is_active": False}, format="json")
        self.assertEqual((r.data["role"], r.data["is_active"]), ("TEACHER", False))
        self.assertEqual(self.client.post("/api/auth/login/", {"email": "a@b.com", "password": STRONG}, format="json").status_code, 401)
        self.assertEqual(self.client.patch(f"/api/auth/admin/users/{admin.pk}/", {"is_active": False}, format="json").status_code, 400)
        self.assertEqual(self.client.get("/api/auth/admin/stats/").data["teachers"], 1)


class ProfileAndTeacherSignupTests(APITestCase):
    def signup(self, email="p@q.com", **extra):
        r = self.client.post("/api/auth/register/", {
            "first_name": "P", "last_name": "Q", "email": email, "password": STRONG, "password_confirm": STRONG, **extra}, format="json")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['access']}")
        return r

    def test_teacher_signup_but_never_admin(self):
        self.assertEqual(self.signup("t@q.com", account_type="TEACHER").data["user"]["role"], "TEACHER")
        r = self.client.post("/api/auth/register/", {
            "first_name": "X", "last_name": "Y", "email": "x@y.com", "password": STRONG, "password_confirm": STRONG,
            "account_type": "ADMIN"}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_change_password_needs_current(self):
        self.signup()
        body = {"current_password": "Wrong!Pass1", "password": "New!Passw0rd", "password_confirm": "New!Passw0rd"}
        self.assertEqual(self.client.post("/api/auth/me/password/", body, format="json").status_code, 400)
        body["current_password"] = STRONG
        self.assertEqual(self.client.post("/api/auth/me/password/", body, format="json").status_code, 200)
        self.assertTrue(User.objects.get(email="p@q.com").check_password("New!Passw0rd"))

    def test_change_email_unique_and_password_checked(self):
        self.signup("a1@q.com")
        User.objects.create_user("taken@q.com", STRONG, first_name="T", last_name="T")
        self.assertEqual(self.client.post("/api/auth/me/email/", {"email": "taken@q.com", "password": STRONG}, format="json").status_code, 400)
        self.assertEqual(self.client.post("/api/auth/me/email/", {"email": "new@q.com", "password": "bad"}, format="json").status_code, 400)
        self.assertEqual(self.client.post("/api/auth/me/email/", {"email": "new@q.com", "password": STRONG}, format="json").status_code, 200)

    def test_avatar_upload_and_goals(self):
        import io

        from django.core.files.uploadedfile import SimpleUploadedFile
        from PIL import Image

        self.signup("av@q.com")
        buf = io.BytesIO()
        Image.new("RGB", (400, 300), "blue").save(buf, "PNG")
        r = self.client.post("/api/auth/me/avatar/", {"avatar": SimpleUploadedFile("a.png", buf.getvalue(), "image/png")}, format="multipart")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.data["avatar"].startswith("data:image/jpeg;base64,"))
        bad = self.client.post("/api/auth/me/avatar/", {"avatar": SimpleUploadedFile("a.png", b"not an image", "image/png")}, format="multipart")
        self.assertEqual(bad.status_code, 400)
        r = self.client.patch("/api/auth/me/", {"goals": "Devenir admin réseau"}, format="json")
        self.assertEqual(r.data["goals"], "Devenir admin réseau")

    def test_delete_own_account_requires_password(self):
        self.signup("del@q.com")
        self.assertEqual(self.client.delete("/api/auth/me/", {"password": "bad"}, format="json").status_code, 400)
        self.assertEqual(self.client.delete("/api/auth/me/", {"password": STRONG}, format="json").status_code, 204)
        self.assertFalse(User.objects.filter(email="del@q.com").exists())
