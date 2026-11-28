from django.urls import path

from . import views as v

urlpatterns = [
    path("meta/", v.MetaView.as_view()),
    # Apprenant
    path("courses/", v.CatalogView.as_view()),
    path("courses/<int:pk>/", v.CourseDetailView.as_view()),
    path("courses/<int:pk>/summary/", v.CourseSummaryView.as_view()),
    path("courses/<int:pk>/enroll/", v.EnrollView.as_view()),
    path("courses/<int:pk>/report/", v.CourseReportView.as_view()),
    path("courses/<int:pk>/reports/", v.CourseReportCreateView.as_view()),
    path("my/courses/", v.MyCoursesView.as_view()),
    path("my/summary/", v.MySummaryView.as_view()),
    path("my/certificates/", v.MyCertificatesView.as_view()),
    path("certificates/verify/<uuid:code>/", v.CertificateVerifyView.as_view()),
    path("chapters/<int:pk>/", v.ChapterDetailView.as_view()),
    path("chapters/<int:pk>/complete/", v.ChapterCompleteView.as_view()),
    path("chapters/<int:pk>/time/", v.ChapterTimeView.as_view()),
    # Enseignant / Admin
    path("manage/courses/", v.ManageCourseListView.as_view()),
    path("manage/courses/<int:pk>/", v.ManageCourseDetailView.as_view()),
    path("manage/courses/<int:course_id>/chapters/", v.ChapterCreateView.as_view()),
    path("manage/courses/<int:course_id>/documents/", v.DocumentUploadView.as_view()),
    path("manage/courses/<int:pk>/<str:action>/", v.CourseStatusView.as_view()),
    path("manage/chapters/<int:pk>/", v.ChapterManageView.as_view()),
    path("manage/documents/<int:pk>/", v.DocumentDeleteView.as_view()),
    path("manage/documents/<int:pk>/reindex/", v.DocumentReindexView.as_view()),
    path("admin/stats/", v.AdminStatsView.as_view()),
    path("admin/reports/", v.AdminReportListView.as_view()),
    path("admin/reports/<int:pk>/", v.AdminReportDetailView.as_view()),
    path("admin/domains/", v.DomainViewSet.as_view()),
    path("admin/domains/<int:pk>/", v.DomainDetailView.as_view()),
    path("admin/levels/", v.LevelListView.as_view()),
    path("admin/levels/<int:pk>/", v.LevelDetailView.as_view()),
    path("admin/categories/", v.CategoryListView.as_view()),
    path("admin/categories/<int:pk>/", v.CategoryDetailView.as_view()),
    # Interne
    path("internal/chapters/<int:pk>/", v.InternalChapterView.as_view()),
    path("internal/chapters/<int:pk>/access/", v.InternalChapterAccessView.as_view()),
    path("internal/courses/<int:pk>/material/", v.InternalCourseMaterialView.as_view()),
    path("internal/access/", v.InternalAccessView.as_view()),
    path("internal/progress/", v.InternalProgressView.as_view()),
]
