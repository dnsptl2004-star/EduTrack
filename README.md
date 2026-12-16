# EduTrack — Student, Faculty & Academic Management System

Complete MCA Final Semester Project built with **React (Vite + Tailwind CSS + Recharts)**, **Node.js (Express MVC)**, and **MySQL 8 (`mysql2` parameterized SQL)**.

## Quick Start (Windows)
1. Configure database credentials in `backend/.env` (copy from `backend/.env.example` if needed).
2. Run **`setup.bat`** (installs backend & frontend packages, creates database, runs `schema.sql`, imports `seed.sql`, and verifies row counts).
3. Run **`start.bat`** (launches Backend on `http://localhost:5000` and Frontend on `http://localhost:5173`).

## Demo Login Credentials (All Passwords: `Demo@123`)

| Role | Email | Password | Portal Scope |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@edutrack.edu` | `Demo@123` | Full system control, CSV import, timetable, reports, audit logs |
| **Teacher** | `teacher1@edutrack.edu` | `Demo@123` | Assigned classes (`MCA-S1`..), attendance (2-day window), grading, marks |
| **Student** | `student1@edutrack.edu` | `Demo@123` | Own attendance calendar (95%), timetable, assignments, PDF report card |
| **Parent** | `parent1@edutrack.edu` | `Demo@123` | Linked children (`Aarav Patel` & `Harsh Agarwal`) with Child Switcher |

> Additional seeded accounts: `teacher2..teacher8@edutrack.edu`, `student2..student30@edutrack.edu`, `parent2..parent20@edutrack.edu` (all `Demo@123`).

## Implemented Modules (12)
1. **Auth & Users:** JWT (`1h`), `bcrypt` (10 rounds), `/api/auth/me`, change password, 5/min/IP login rate limit, user lifecycle.
2. **Students:** Transactional admission, guardian linking, search/filter/paginate, soft delete, CSV bulk import with per-row error report.
3. **Faculty:** Teacher profiles, subject/class allocations, teaching workload summary.
4. **Academic Structure:** Sessions, classes, sections, subjects, class-subject curriculum mapping.
5. **Attendance:** Transactional bulk mark/upsert, future-date rejection, 2-day teacher edit window, admin override, `%` calculation, `<75%` defaulters, monthly calendar.
6. **Timetable:** Per-class and per-teacher schedules with strict section & teacher clash detection (`409 Conflict`).
7. **Assignments:** Create with due date, student submission (`on_time`/`late`), teacher grading with feedback.
8. **Exams & Marks:** Exam schedule, marks entry (`0 <= marks <= max_marks`), `O`–`F` grades, pass/fail, dense class rank, PDFKit report card, CSV result export.
9. **Announcements:** Target `all`, `role`, or `class` with optional expiry.
10. **Role Dashboards:** KPI cards and Recharts charts for Admin, Teacher, Student, and Parent.
11. **Reports:** Attendance, `<75%` defaulters, and exam results exportable to CSV and PDF.
12. **Audit Logs:** Immutable tracking of failed logins, marks/attendance edits, and user changes.

## Project Structure
- `backend/` — Express MVC API (`src/{config,routes,controllers,services,middleware,validators,utils,tests}`)
- `frontend/` — React + Vite + Tailwind SPA (`src/{api,context,hooks,components,layouts,pages,routes,utils}`)
- `database/` — `schema.sql`, `seed.sql`, `generate-hashes.js`, `init-db.js`
- `docs/` — `requirements.md`, `role-matrix.md`, `sitemap.md`, `use-cases.md`, `api.md`, `EduTrack.postman_collection.json`, `viva-qa.md`, `demo-script.md`
- `design/` — `architecture.md`
- `report/` — `MCA_Project_Report.md`

## Running Automated Tests
```bash
cd backend
npm test
```
