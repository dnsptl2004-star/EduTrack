# EduTrack — Functional & Non-Functional Requirements

## 1. System Overview
EduTrack is a web-based Student, Faculty, and Academic Management System supporting four role-based portals: **Admin**, **Teacher**, **Student**, and **Parent**.

## 2. User Roles & Ownership Rules
| Role | Access Scope | Enforcement Layer |
| :--- | :--- | :--- |
| **Admin** | Full system control across all modules and users | RBAC middleware (`authorize('admin')`) |
| **Teacher** | Only assigned classes, sections, and subjects (`teacher_assignments`) | RBAC middleware + service-layer ownership checks |
| **Student** | Only own profile, attendance, timetable, assignments, marks, and targeted announcements | RBAC middleware + `user_id -> student_id` service checks |
| **Parent** | Only linked children's data (`student_guardian` mapping) | RBAC middleware + `guardian -> student_guardian` ownership checks |

## 3. Functional Requirements (12 Modules)
1. **Auth & User Management:** Login with JWT (1h expiry), `/api/auth/me`, change password (bcrypt 10 rounds), admin user creation, activation/deactivation (soft delete), password reset, login rate limit (5 attempts/min/IP).
2. **Students:** Admission with auto/unique admission number, guardian creation & linking (`student_guardian`), search/filter/sort/paginate, soft delete (`is_active = 0`), CSV bulk import with per-row validation & downloadable/structured error report.
3. **Faculty:** Teacher profile management, employee code, qualification/specialization, subject/class assignment (`teacher_assignments`), workload summary (assigned classes, sections, subjects, weekly timetable periods).
4. **Academic Structure:** Academic sessions (only one active or tracked), classes (e.g., Grade 9–12 / MCA Sem 1–4), sections per class, subjects, and class-subject mappings (`class_subjects`).
5. **Attendance:** Teacher bulk-marks attendance per class/section/date; future dates rejected; transactional upsert (`ON DUPLICATE KEY UPDATE`); teacher edit window strictly 2 days from attendance date; admin can edit anytime; per-student attendance percentage; low-attendance defaulters list (`< 75%`); monthly calendar view.
6. **Timetable:** Class/section and teacher views; strict clash detection preventing double-booking the same teacher OR same section on the same day and period.
7. **Assignments:** Teacher creates assignments per class/section/subject with due date and max marks; students submit text/URL; system computes `on_time` vs `late` status; teacher grades with feedback.
8. **Exams & Marks:** Exam scheduling, exam subjects with max/pass marks, marks entry (`0 <= marks <= max_marks`), automated grade calculation (`O >= 90`, `A+ >= 80`, `A >= 70`, `B >= 60`, `C >= 50`, `D >= 40`, `F < 40`), pass/fail status, class rank calculation, PDF report card (`pdfkit`), CSV result export (`json2csv`).
9. **Announcements:** Create announcements targeted to `all`, specific `role`, or specific `class`, with optional `expires_at` filtering.
10. **Role-Specific Dashboards:** Summary KPI cards and Recharts visualizations tailored for Admin, Teacher, Student, and Parent.
11. **Reports:** Attendance summary report, Exam results report, Defaulters (`< 75%`) report, exportable to CSV and PDF.
12. **Audit Log:** Immutable log capturing marks edits, attendance edits, user create/update/reset/deactivate actions, and failed login attempts; searchable Admin viewer.

## 4. Non-Functional Requirements
- **Security:** Helmet HTTP headers, restricted CORS (`CORS_ORIGIN`), rate limiting, Joi request validation, parameterized SQL queries (`mysql2`), bcrypt (10 rounds), no password hashes ever returned in API responses.
- **Database Integrity:** 3NF schema, primary/foreign keys, `UNIQUE` and `CHECK` constraints, `ON DELETE` rules, composite indexes, `created_at` / `updated_at`, soft deletes (`is_active`), ACID transactions for multi-table writes.
- **Reliability & Observability:** Winston structured logging, HTTP request logging, central error handler, graceful shutdown on `SIGINT`/`SIGTERM`, `/api/health` readiness endpoint.
- **Usability:** Clean responsive blue/white UI, loading/empty/error states, accessible form labels, confirmation before delete/deactivate.
