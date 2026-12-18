from django.urls import path
from .views import (
    AdminDashboardView,
    AnnouncementDetailView,
    AnnouncementsView,
    AttendanceReportView,
    AuditLogsView,
    DefaultersReportView,
    ExamMarksEntryView,
    ExamMarkDeleteView,
    ExamMarksSheetView,
    ExamResultsCsvView,
    ExamResultsView,
    ExamDetailView,
    ExamSubjectsView,
    ExamsView,
    ParentDashboardView,
    ResultsReportView,
    StudentDashboardView,
    StudentExamResultView,
    StudentReportCardPdfView,
    TeacherDashboardView,
)

urlpatterns = [
    path('exams', ExamsView.as_view()),
    path('exams/<int:exam_id>', ExamDetailView.as_view()),
    path('exams/<int:exam_id>/subjects', ExamSubjectsView.as_view()),
    path('exams/<int:exam_id>/marks-sheet', ExamMarksSheetView.as_view()),
    path('exams/<int:exam_id>/marks', ExamMarksEntryView.as_view()),
    path('exams/<int:exam_id>/marks/<int:student_id>', ExamMarkDeleteView.as_view()),
    path('exams/<int:exam_id>/results', ExamResultsView.as_view()),
    path('exams/<int:exam_id>/results.csv', ExamResultsCsvView.as_view()),
    path('exams/<int:exam_id>/student/<int:student_id>/result', StudentExamResultView.as_view()),
    path('exams/<int:exam_id>/student/<int:student_id>/report-card.pdf', StudentReportCardPdfView.as_view()),

    path('announcements', AnnouncementsView.as_view()),
    path('announcements/<int:ann_id>', AnnouncementDetailView.as_view()),

    path('dashboard/admin', AdminDashboardView.as_view()),
    path('dashboard/teacher', TeacherDashboardView.as_view()),
    path('dashboard/student', StudentDashboardView.as_view()),
    path('dashboard/parent', ParentDashboardView.as_view()),

    path('reports/attendance', AttendanceReportView.as_view()),
    path('reports/defaulters', DefaultersReportView.as_view()),
    path('reports/results', ResultsReportView.as_view()),

    path('audit-logs', AuditLogsView.as_view()),
]
