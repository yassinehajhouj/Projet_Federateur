from django.urls import path

from . import views

urlpatterns = [
    path("register/", views.RegisterView.as_view()),
    path("login/", views.LoginView.as_view()),
    path("refresh/", views.RefreshView.as_view()),
    path("google/", views.GoogleAuthView.as_view()),
    path("password-reset/", views.PasswordResetRequestView.as_view()),
    path("password-reset/confirm/", views.PasswordResetConfirmView.as_view()),
    path("me/", views.MeView.as_view()),
    path("me/password/", views.ChangePasswordView.as_view()),
    path("me/email/", views.ChangeEmailView.as_view()),
    path("me/avatar/", views.AvatarView.as_view()),
    path("me/preferences/", views.PreferencesView.as_view()),
    path("teacher-requests/", views.TeacherRequestView.as_view()),
    path("admin/users/", views.AdminUserListView.as_view()),
    path("admin/users/<int:pk>/", views.AdminUserDetailView.as_view()),
    path("admin/stats/", views.AdminStatsView.as_view()),
    path("admin/teacher-requests/", views.AdminTeacherRequestsView.as_view()),
    path("admin/teacher-requests/<int:pk>/review/", views.AdminTeacherRequestReviewView.as_view()),
    path("internal/users/", views.InternalUsersView.as_view()),
]
