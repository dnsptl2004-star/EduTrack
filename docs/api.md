# EduTrack REST API Documentation

Base URL: `http://localhost:5000/api`  
Standard JSON envelope: `{ "success": boolean, "message": string, "data": any, "errors": array | null }`

## Health
- `GET /health` — Public health & MySQL connectivity check.

## Auth (`/auth`)
- `POST /auth/login` — Rate limited (5/min/IP). Body: `{ email, password }`. Returns `{ token, user }`.
- `GET /auth/me` — Bearer token required. Returns authenticated user + role profile (`teacher`, `student`, or `guardian` + `children`).
- `PUT /auth/change-password` — Bearer token required. Body: `{ currentPassword, newPassword }`.

## Users (`/users`) — Admin Only
- `GET /users?page=1&limit=10&search=&role=&isActive=&sortBy=&sortOrder=`
- `POST /users` — Body: `{ fullName, email, password, role, phone }`
- `PATCH /users/:id/status` — Body: `{ isActive }`
- `PATCH /users/:id/reset-password` — Body: `{ newPassword }`

## Academic Structure (`/academics`)
- `GET /academics/sessions`, `POST /academics/sessions` (Admin), `PATCH /academics/sessions/:id/current` (Admin)
- `GET /academics/classes`, `POST /academics/classes` (Admin), `PUT /academics/classes/:id` (Admin), `DELETE /academics/classes/:id` (Admin)
- `GET /academics/sections?classId=`, `POST /academics/sections` (Admin), `DELETE /academics/sections/:id` (Admin)
- `GET /academics/subjects`, `POST /academics/subjects` (Admin), `PUT /academics/subjects/:id` (Admin), `DELETE /academics/subjects/:id` (Admin)
- `GET /academics/class-subjects?classId=`, `POST /academics/class-subjects` (Admin), `DELETE /academics/class-subjects/:id` (Admin)

## Students (`/students`)
- `GET /students?page=&limit=&search=&classId=&sectionId=&sortBy=&sortOrder=` (Scoped by role ownership)
- `GET /students/:id` (Ownership checked)
- `POST /students` (Admin) — Transactional admission + optional guardian link
- `PUT /students/:id` (Admin)
- `DELETE /students/:id` (Admin soft delete)
- `POST /students/:id/guardians` (Admin)
- `POST /students/bulk-import` (Admin) — Body: `{ csvText }`, returns `{ totalRows, createdCount, failedCount, errors }`

## Teachers (`/teachers`)
- `GET /teachers?page=&limit=&search=` (Admin / own Teacher)
- `POST /teachers` (Admin)
- `PUT /teachers/:id` (Admin)
- `DELETE /teachers/:id` (Admin soft delete)
- `GET /teachers/:id/workload` (Admin / own Teacher)
- `GET /teachers/assignments?teacherId=&classId=&sectionId=` (Admin / own Teacher)
- `POST /teachers/assignments` (Admin)
- `DELETE /teachers/assignments/:id` (Admin)

## Attendance (`/attendance`)
- `GET /attendance/sheet?sectionId=&date=` (Admin / assigned Teacher)
- `POST /attendance/bulk` (Admin / assigned Teacher within 2-day window, no future dates)
- `GET /attendance/student/:studentId?month=YYYY-MM` (Ownership checked)
- `GET /attendance/defaulters?threshold=75&classId=&sectionId=` (Admin / assigned Teacher)

## Timetable (`/timetable`)
- `GET /timetable?classId=&sectionId=&teacherId=&studentId=` (Role-scoped)
- `POST /timetable` (Admin, enforces section & teacher clash detection -> 409 on clash)
- `DELETE /timetable/:id` (Admin)

## Assignments (`/assignments`)
- `GET /assignments?classId=&sectionId=&studentId=` (Role-scoped)
- `POST /assignments` (Admin / assigned Teacher)
- `DELETE /assignments/:id` (Admin / owning Teacher)
- `POST /assignments/:id/submit` (Student — computes `on_time` vs `late`)
- `GET /assignments/:id/submissions` (Admin / owning Teacher)
- `PATCH /assignments/submissions/:submissionId/grade` (Admin / owning Teacher)

## Exams & Marks (`/exams`)
- `GET /exams?sessionId=`
- `POST /exams` (Admin)
- `POST /exams/:id/subjects` (Admin)
- `GET /exams/:id/marks-sheet?sectionId=&subjectId=` (Admin / assigned Teacher)
- `POST /exams/:id/marks` (Admin / assigned Teacher, validates `0 <= marks <= max_marks`)
- `GET /exams/:id/results?classId=&sectionId=` (Admin / Teacher — grades, pass/fail, class rank)
- `GET /exams/:id/results.csv?classId=&sectionId=` (Admin / Teacher)
- `GET /exams/:id/student/:studentId/result` (Ownership checked)
- `GET /exams/:id/student/:studentId/report-card.pdf` (Ownership checked — PDF stream)

## Announcements (`/announcements`)
- `GET /announcements?includeExpired=false` (Filtered by role/class/expiry)
- `POST /announcements` (Admin)
- `DELETE /announcements/:id` (Admin)

## Dashboards (`/dashboard`)
- `GET /dashboard/admin`
- `GET /dashboard/teacher`
- `GET /dashboard/student`
- `GET /dashboard/parent?studentId=`

## Reports (`/reports`) — Admin & Teacher
- `GET /reports/attendance?classId=&sectionId=&month=&format=json|csv|pdf`
- `GET /reports/defaulters?threshold=75&classId=&sectionId=&format=json|csv|pdf`
- `GET /reports/results?examId=&classId=&sectionId=&format=json|csv|pdf`

## Audit Logs (`/audit-logs`) — Admin Only
- `GET /audit-logs?page=&limit=&search=&action=&entityType=`
