# EduTrack — 50 Viva Questions & Answers

### Section A: Project Overview & Architecture (1–10)
1. **What is EduTrack?**
   EduTrack is a full-stack Student, Faculty, and Academic Management System built for MCA operations with four role-based portals: Admin, Teacher, Student, and Parent.
2. **Which architecture pattern did you use?**
   A three-tier client-server architecture with a React SPA frontend, an Express MVC (`routes -> controllers -> services`) REST API backend, and a MySQL 8 relational database.
3. **Why did you separate Controllers and Services?**
   Controllers handle HTTP request/response extraction and status codes, while Services encapsulate business rules, ownership checks, and database transactions—making logic reusable and testable.
4. **How do you standardize API responses?**
   Every response uses `sendResponse()` or `errorHandler` to return `{ success, message, data, errors }`.
5. **What is `asyncHandler` and why is it needed?**
   It wraps async route handlers and forwards rejected promises to Express's central `errorHandler`, avoiding repetitive `try/catch` blocks.
6. **What is `ApiError`?**
   A custom `Error` subclass carrying `statusCode`, `message`, optional `errors`, and `isOperational = true` for clean HTTP error mapping.
7. **Why use Vite instead of Create React App?**
   Vite uses native ES modules and esbuild for near-instant dev server startup and fast production bundling.
8. **How does the frontend talk to the backend?**
   Through a central Axios instance (`src/api/client.js`) with request/response interceptors.
9. **What happens if a user's JWT expires while using the app?**
   The Axios response interceptor catches HTTP `401`, clears `localStorage`, and redirects the user to `/login`.
10. **What does `GET /api/health` verify?**
    It pings the MySQL connection pool and returns `{ status: 'ok', database: 'connected' | 'disconnected', uptimeSeconds }`.

### Section B: Authentication, Security & RBAC (11–22)
11. **How are passwords stored in the database?**
    Hashed with `bcrypt` using 10 salt rounds (`SALT_ROUNDS = 10`); plain passwords are never stored or returned.
12. **How long is the JWT valid and what payload does it carry?**
    Valid for `1h` (`JWT_EXPIRES_IN=1h`), carrying `{ userId, role }`.
13. **Why not store all user data inside the JWT?**
    Looking up the user on each request in `authenticate` middleware ensures deactivated users (`is_active = 0`) are immediately blocked even before token expiry.
14. **Difference between Authentication and Authorization?**
    Authentication (`authenticate`) verifies *who* you are via JWT; Authorization (`authorize('admin')`) verifies *what* your role is permitted to do.
15. **What is service-layer ownership enforcement?**
    Even if a user has the right role (e.g., `teacher` or `parent`), `ownership.service.js` checks `teacher_assignments` or `student_guardian` so they cannot read/modify another teacher's class or another parent's child.
16. **How did you prevent brute-force login attacks?**
    `loginRateLimiter` via `express-rate-limit` limits `POST /api/auth/login` to 5 requests per minute per IP (`429 Too Many Requests`), and failed logins are written to `audit_logs`.
17. **How is SQL injection prevented?**
    Every query uses parameterized `?` placeholders via `mysql2` (`pool.execute`), never string concatenation of user input.
18. **How is dynamic sorting kept safe from SQL injection?**
    `parsePagination()` maps requested `sortBy` keys against an explicit per-module whitelist (`ALLOWED_SORT`) before building `ORDER BY`.
19. **What security middleware is enabled in `app.js`?**
    `helmet()` for HTTP security headers, `cors()` restricted to `CORS_ORIGIN`, `express.json({ limit: '2mb' })`, and `apiRateLimiter`.
20. **How is input validation handled?**
    Via Joi schemas and the `validate()` middleware using `abortEarly: false` and `stripUnknown: true`.
21. **How are secrets protected from Git leaks?**
    `.env` and `backend/.env` are listed in `.gitignore`, while `.env.example` provides safe template keys.
22. **What events are recorded in `audit_logs`?**
    Failed logins, password changes, user creation/status/password reset, student/teacher CRUD, CSV bulk imports, attendance bulk marks, timetable changes, marks updates, and announcements.

### Section C: Database & Normalization (23–32)
23. **How many tables are in EduTrack and what normal form are they in?**
    20 InnoDB tables normalized to **3NF** (Third Normal Form).
24. **Give an example of 3NF in EduTrack.**
    `classes` stores `session_id` instead of repeating `session_name`/`start_date`; `students` stores `class_id` and `user_id` instead of duplicating user credentials or class metadata.
25. **Why use a `student_guardian` junction table?**
    Because a parent can have multiple children and a student can have multiple guardians (many-to-many relationship).
26. **What are soft deletes and where are they used?**
    Setting `is_active = 0` instead of `DELETE` preserves historical attendance, marks, and audit references without breaking foreign keys.
27. **What `ON DELETE` rules did you use?**
    `ON DELETE RESTRICT` on historical references (e.g. `marks -> students`, `attendance -> students`), `ON DELETE CASCADE` on structural child rows (`sections -> classes`, `exam_subjects -> exams`), and `ON DELETE SET NULL` on `audit_logs -> users`.
28. **Where are database transactions used?**
    `withTransaction()` wraps multi-table operations like student admission (`users` + `students` + `guardians` + `student_guardian`), teacher creation, bulk attendance upsert, and bulk marks entry.
29. **What `CHECK` constraints exist in the schema?**
    `end_date > start_date` on `academic_sessions`, `capacity > 0` on `sections`, `credits > 0` on `subjects`, `period_number BETWEEN 1 AND 10` & `end_time > start_time` on `timetable`, and `marks_obtained >= 0` on `marks`.
30. **Why add composite indexes?**
    Composite indexes like `idx_att_section_date (section_id, attendance_date)` and `idx_ann_target` speed up filtered queries without full table scans.
31. **How does `ON DUPLICATE KEY UPDATE` help attendance and marks?**
    It performs atomic idempotent upserts against unique keys (`uq_att_student_date`, `uq_marks_es_student`), avoiding duplicate rows on re-submission.
32. **How did you generate real password hashes for `seed.sql`?**
    Using `database/generate-hashes.js` with `bcrypt.hash('Demo@123', 10)`.

### Section D: Core Modules & Business Rules (33–43)
33. **Explain the 2-day attendance edit rule.**
    In `attendance.service.js`, future dates are rejected (`400`), and if `req.user.role === 'teacher'`, any date older than 2 days from today is rejected (`403`); Admins can edit anytime.
34. **How is attendance percentage calculated?**
    `(present + late + excused) / total_days * 100`.
35. **How are attendance defaulters identified?**
    SQL `GROUP BY student_id` with `HAVING percentage < 75` (configurable threshold).
36. **How does timetable clash detection work?**
    Before inserting a slot, `timetable.service.js` checks both `(section_id, day_of_week, period_number)` and `(teacher_id, day_of_week, period_number)`, reinforced by database `UNIQUE` constraints; clashes return `409 Conflict`.
37. **How does CSV bulk import handle invalid rows?**
    `bulkImportStudents()` validates each row independently inside a loop, admits valid rows transactionally, catches per-row errors, and returns `{ totalRows, createdCount, failedCount, errors }`.
38. **How does assignment late status work?**
    On submission, the backend compares `new Date() > new Date(assignment.due_date)` and sets `submission_status` to `'late'` or `'on_time'`.
39. **What grading scale is implemented?**
    `O >= 90`, `A+ >= 80`, `A >= 70`, `B >= 60`, `C >= 50`, `D >= 40`, `F < 40`.
40. **How is class rank computed if two students tie or one fails?**
    Students are sorted by overall percentage descending per class; tied percentages share the same dense rank, and failing students (`FAIL`) receive `rank: null`.
41. **How are PDF report cards generated?**
    Server-side in `exams.service.js` using `PDFDocument` (`pdfkit`), streamed as `application/pdf` with subject marks, grade, pass/fail, and rank.
42. **How does announcement targeting work?**
    Announcements support `target_type` (`all`, `role`, `class`) and `expires_at`; non-admin users automatically see only non-expired announcements matching their role or class (or linked children's classes for parents).
43. **How does the Parent Child Switcher work?**
    `/api/auth/me` loads `children[]` from `student_guardian`. The header dropdown updates `selectedChildId` in `AuthContext`, triggering dashboard, attendance, timetable, assignments, and results pages to reload for the chosen child.

### Section E: Testing, Deployment & Improvements (44–50)
44. **How did you test the backend?**
    Using **Jest** and **Supertest** (`npm test`), covering 6 test suites and 31 test cases across auth, RBAC, ownership, CSV import, attendance rules, timetable clashes, marks/PDF/CSV, and audit logs.
45. **Why mock `config/db` in unit/API tests?**
    Mocking `db.query` and `db.withTransaction` allows tests to run fast and deterministically in CI without needing a live database, while E2E verification tests the real MySQL/TiDB instance.
46. **How does graceful shutdown work in `server.js`?**
    Listens for `SIGINT`/`SIGTERM`, stops accepting new HTTP connections via `server.close()`, closes the MySQL pool cleanly via `closePool()`, and exits.
47. **How are Winston logs structured?**
    Console colorized logs in development and JSON logs written to `logs/error.log` and `logs/combined.log` (silenced in `test` mode).
48. **How is MySQL TLS handled in EduTrack?**
    `config/env.js` auto-enables TLS when `DB_SSL=true` or when connecting to `tidbcloud.com`, while working out-of-the-box without TLS on local MySQL 8.
49. **What is one limitation of the current system?**
    Attendance is daily per section rather than period-wise, and email/SMS notifications are not yet integrated.
50. **How would you scale EduTrack for a multi-college university?**
    Add a `tenant_id` (college/campus) partition, Redis caching for read-heavy timetables/dashboards, background job queues for bulk PDF generation, and horizontal Node.js clustering behind Nginx.
