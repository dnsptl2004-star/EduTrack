# EduTrack: Student, Faculty and Academic Management System
**MCA Final Semester Project Report**

---

## 1. Abstract
EduTrack is a full-stack, role-based Student, Faculty, and Academic Management System engineered to digitize and unify daily academic operations across higher-education institutions. Built on a clean three-tier architecture using **React (Vite + Tailwind CSS + Recharts)**, **Node.js (Express MVC)**, and **MySQL 8 (`mysql2` parameterized SQL)**, EduTrack provides four isolated portals for **Admin**, **Teacher**, **Student**, and **Parent** users. Key capabilities include transactional student admission with CSV bulk import, clash-free timetable scheduling, teacher attendance marking with a strict 2-day edit window and automated `<75%` defaulter detection, coursework assignment submission (`on_time`/`late`) and grading, examination marks calculation with automated `O`–`F` grades, class ranking, PDF report card generation (`pdfkit`), CSV exports (`json2csv`), targeted announcements, and an immutable security audit log.

---

## 2. Introduction
Academic institutions frequently manage student records, attendance registers, timetables, internal assignments, and examination results using disconnected spreadsheets or paper files. This fragmentation causes duplicate data entry, timetable scheduling clashes, delayed defaulter identification, and lack of real-time visibility for students and parents. **EduTrack** solves these operational bottlenecks through a centralized, normalized relational database and strict role-based access control (RBAC) with service-layer ownership enforcement.

---

## 3. Problem Statement
1. Manual attendance registers delay identification of students falling below the mandatory **75% attendance threshold**.
2. Uncoordinated timetable creation leads to double-booking of teachers or lecture rooms/sections.
3. Delayed compilation of examination marks, percentage calculations, grades, and ranks increases administrative errors.
4. Parents lack a secure, real-time portal to monitor linked children's attendance, assignments, and grades.
5. Lack of auditability makes unauthorized edits to marks, attendance, or user accounts hard to trace.

---

## 4. Objectives
- Implement secure JWT authentication (1-hour expiry), `bcrypt` password hashing (10 rounds), and IP-based login rate limiting (5/min/IP).
- Enforce strict RBAC and service-layer data ownership across Admin, Teacher, Student, and Parent roles.
- Design a 3NF MySQL schema with 20 tables, ACID transactions, foreign keys, `CHECK` constraints, and soft deletes (`is_active`).
- Automate attendance percentages, defaulter detection (`<75%`), timetable clash detection, `O`–`F` grade computation, dense class ranking, and PDF/CSV generation.
- Provide responsive dashboards with interactive Recharts visualizations and an immutable audit trail.

---

## 5. Scope
- **In Scope:** User & RBAC management, academic sessions/classes/sections/subjects, student admissions + guardian linking + CSV bulk import, faculty workload, attendance marking/calendar/defaulters, clash-free timetable, assignment lifecycle, exams/marks/report cards, announcements with expiry, dashboards, CSV/PDF reports, and audit logs.
- **Out of Scope (Current Release):** Online fee payment gateway, biometric/RFID hardware integration, SMS/email SMTP delivery, and mobile native apps.

---

## 6. Feasibility Study
| Feasibility Type | Assessment |
| :--- | :--- |
| **Technical Feasibility** | Built using mature open-source technologies (Node.js v22, Express 4, React 18, Tailwind CSS 3, MySQL 8/TiDB). Runs smoothly on standard Windows 10/11 hardware and cloud MySQL tiers. |
| **Economic Feasibility** | Zero licensing cost—all libraries (`mysql2`, `pdfkit`, `json2csv`, `recharts`, `jest`) are MIT/ISC licensed. Reduces stationery, printing, and manual clerical overhead. |
| **Operational Feasibility** | Clean blue/white UI with role-specific sidebars, quick filters, bulk "Mark All Present" attendance grid, and one-click PDF/CSV downloads minimizes training time for faculty and staff. |

---

## 7. Existing System vs. Proposed System

| Parameter | Existing Manual / Spreadsheet System | Proposed EduTrack System |
| :--- | :--- | :--- |
| **Attendance Tracking** | Paper registers; monthly manual percentage calculation | Digital bulk grid, transactional upsert, instant % & `<75%` defaulters |
| **Timetable Scheduling** | Error-prone manual sheets with frequent teacher clashes | Automated server-side section & teacher clash detection (`409 Conflict`) |
| **Access Control** | Shared files with no row-level ownership | JWT + RBAC middleware + service-layer ownership checks |
| **Report Cards & Exports** | Manually typed Word/Excel sheets | Instant PDFKit report card & CSV exports with auto grades & rank |
| **Parent Visibility** | Only during physical PTM meetings | 24x7 Parent Portal with multi-child switcher |
| **Accountability** | No change history | Immutable `audit_logs` table for marks, attendance, users & failed logins |

---

## 8. Software Requirements Specification (SRS)
### 8.1 Functional Requirements
- **FR-1 Authentication:** Login, profile inspection (`/me`), password change, admin user creation/deactivation/reset.
- **FR-2 Student Management:** Admission with guardian linking, paginated search/filter, soft delete, CSV bulk import with error report.
- **FR-3 Faculty & Academics:** Sessions, classes, sections, subjects, class-subject mapping, teacher assignment, workload calculation.
- **FR-4 Attendance:** Bulk upsert per section/date, future-date rejection, 2-day teacher edit window, admin override, calendar view, `<75%` defaulters.
- **FR-5 Timetable & Assignments:** Clash-free slot creation, assignment publish, student submission (`on_time`/`late`), teacher grading.
- **FR-6 Exams, Reports & Audit:** Exam scheduling, marks validation (`0 <= marks <= max_marks`), `O`–`F` grades, class rank, PDF report card, CSV/PDF reports, announcements with expiry, audit log viewer.

### 8.2 Non-Functional Requirements
- **Security:** Helmet headers, restricted CORS, Joi input validation, parameterized SQL queries, rate limiting, bcrypt 10 rounds.
- **Performance:** Composite indexes on hot query paths (`section_id + attendance_date`, `student_id + status`, `action + created_at`), connection pooling (`connectionLimit: 10`).
- **Maintainability:** Modular MVC (`routes -> controllers -> services -> db`), central `errorHandler`, Winston logging, and Jest + Supertest automated test suite.

### 8.3 Hardware & Software Requirements
- **Client:** Any modern browser (Chrome/Edge/Firefox), 4 GB RAM minimum.
- **Server:** Windows 10/11 or Linux, Node.js v18+ (verified on v22.17.1), MySQL 8.0+ or TiDB Cloud MySQL-compatible cluster.

---

## 9. System Architecture Diagram

```mermaid
flowchart TD
    subgraph Client ["Presentation Tier (React + Vite + Tailwind)"]
        UI["Role Portals: Admin | Teacher | Student | Parent"]
        Axios["Axios Client + JWT Interceptor (401 Auto-Logout)"]
    end

    subgraph Server ["Application Tier (Node.js + Express MVC)"]
        MW["Security & Middleware: Helmet, CORS, RateLimit, Auth, RBAC, Joi"]
        Ctrl["Controllers + asyncHandler"]
        Svc["Services: Ownership, Transactions, Grading, PDFKit, json2csv, Audit"]
    end

    subgraph Data ["Data Tier (MySQL 8 / TiDB)"]
        DB[("20 Normalized 3NF Tables + Indexes + Constraints")]
    end

    UI --> Axios --> MW --> Ctrl --> Svc --> DB
```

---

## 10. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    users ||--o| students : "user_id"
    users ||--o| teachers : "user_id"
    users ||--o| guardians : "user_id"
    academic_sessions ||--|{ classes : "session_id"
    classes ||--|{ sections : "class_id"
    classes ||--|{ class_subjects : "class_id"
    subjects ||--|{ class_subjects : "subject_id"
    students }o--|| classes : "class_id"
    students }o--|| sections : "section_id"
    students ||--|{ student_guardian : "student_id"
    guardians ||--|{ student_guardian : "guardian_id"
    teachers ||--|{ teacher_assignments : "teacher_id"
    sections ||--|{ teacher_assignments : "section_id"
    subjects ||--|{ teacher_assignments : "subject_id"
    students ||--|{ attendance : "student_id"
    sections ||--|{ timetable : "section_id"
    teachers ||--|{ timetable : "teacher_id"
    assignments ||--|{ assignment_submissions : "assignment_id"
    students ||--|{ assignment_submissions : "student_id"
    exams ||--|{ exam_subjects : "exam_id"
    exam_subjects ||--|{ marks : "exam_subject_id"
    students ||--|{ marks : "student_id"
    users ||--o{ audit_logs : "user_id"
```

---

## 11. Data Flow Diagrams (DFD Level 0, Level 1, Level 2)

### 11.1 DFD Level 0 (Context Diagram)
```mermaid
flowchart LR
    Admin((Admin)) -->|Manage Users, Academics, Exams, Reports| Sys["0.0 EduTrack Academic Management System"]
    Teacher((Teacher)) -->|Mark Attendance, Grade Assignments, Enter Marks| Sys
    Student((Student)) -->|Submit Assignments, View Attendance & Results| Sys
    Parent((Parent)) -->|Switch Child, View Progress & Notices| Sys
    Sys -->|Dashboards, PDF Report Cards, CSV Reports, Alerts| Admin
    Sys -->|Rosters, Timetable, Grading Sheets| Teacher
    Sys -->|Calendar, Grades, PDF Report Card| Student
    Sys -->|Child Attendance, Grades, Circulars| Parent
```

### 11.2 DFD Level 1 (Core Subsystems)
```mermaid
flowchart TD
    User((User)) -->|Credentials| P1["1.0 Auth & RBAC"]
    P1 -->|Verified Token| P2["2.0 Student & Faculty Mgmt"]
    P1 -->|Verified Token| P3["3.0 Attendance & Timetable"]
    P1 -->|Verified Token| P4["4.0 Assignments & Exams"]
    P1 -->|Verified Token| P5["5.0 Reports & Audit"]

    P2 <--> D1[(users, students, teachers)]
    P3 <--> D2[(attendance, timetable)]
    P4 <--> D3[(assignments, exams, marks)]
    P5 <--> D4[(announcements, audit_logs)]
```

### 11.3 DFD Level 2 (Exam Marks & Report Card Flow)
```mermaid
flowchart LR
    T((Teacher)) -->|Marks Array| V["4.1 Validate Marks <= Max & Ownership"]
    V -->|Transactional Upsert| DB[(marks table)]
    S((Student/Parent)) -->|Request Report Card| C["4.2 Compute Totals, Grade & Class Rank"]
    DB --> C
    C -->|Render PDF Stream| PDF["4.3 PDFKit Report Card Generator"]
    PDF -->|report-card.pdf| S
```

---

## 12. UML Diagrams

### 12.1 Use Case Diagram
```mermaid
flowchart LR
    A((Admin)) --> UC1["Manage Users & Academics"]
    A --> UC2["Admit Students / CSV Import"]
    A --> UC3["Build Clash-Free Timetable"]
    A --> UC4["Export Reports & View Audit Logs"]
    T((Teacher)) --> UC5["Bulk Mark Attendance (2-Day Window)"]
    T --> UC6["Create & Grade Assignments"]
    T --> UC7["Enter Subject Marks"]
    S((Student)) --> UC8["View Attendance % & Calendar"]
    S --> UC9["Submit Assignment"]
    S --> UC10["Download PDF Report Card"]
    P((Parent)) --> UC11["Switch Linked Child"]
    P --> UC8
    P --> UC10
```

### 12.2 Class Diagram (Domain Model)
```mermaid
classDiagram
    class User {
      +int id
      +string full_name
      +string email
      +enum role
      +boolean is_active
      +login()
      +changePassword()
    }
    class Student {
      +int id
      +string admission_no
      +string roll_no
      +int class_id
      +int section_id
    }
    class Teacher {
      +int id
      +string employee_code
      +string department
      +getWorkload()
    }
    class Guardian {
      +int id
      +string occupation
    }
    class Attendance {
      +date attendance_date
      +enum status
      +bulkMark()
      +getDefaulters()
    }
    class Exam {
      +string name
      +enum exam_type
      +computeResults()
      +generatePdfReportCard()
    }
    User <|-- Student
    User <|-- Teacher
    User <|-- Guardian
    Guardian "*" -- "*" Student : student_guardian
    Teacher "1" -- "*" Attendance : marks
    Student "1" -- "*" Attendance : has
    Student "1" -- "*" Exam : appears_in
```

### 12.3 Sequence Diagrams
#### Login Sequence
```mermaid
sequenceDiagram
    participant U as User Browser
    participant R as Auth Route (RateLimit + Joi)
    participant S as AuthService
    participant DB as MySQL (users, audit_logs)

    U->>R: POST /api/auth/login {email, password}
    R->>S: login(email, password)
    S->>DB: SELECT user WHERE email = ?
    alt Invalid Password or Unknown Email
        S->>DB: INSERT audit_logs (LOGIN_FAILED)
        S-->>U: 401 Invalid email or password
    else Valid Credentials
        S->>S: bcrypt.compare() & jwt.sign(1h)
        S->>DB: UPDATE users SET last_login_at = NOW()
        S-->>U: 200 {token, user}
    end
```

#### Attendance Marking Sequence
```mermaid
sequenceDiagram
    participant T as Teacher UI
    participant MW as Auth + Ownership
    participant S as AttendanceService
    participant DB as MySQL (attendance, audit_logs)

    T->>MW: POST /api/attendance/bulk
    MW->>S: bulkMarkAttendance(user, data)
    S->>S: Check date <= today & age <= 2 days
    S->>S: assertTeacherOwnsSection(teacherId, sectionId)
    S->>DB: BEGIN TRANSACTION -> Upsert records -> COMMIT
    S->>DB: INSERT audit_logs (ATTENDANCE_BULK_MARKED)
    S-->>T: 200 {savedCount}
```

#### Exam Result & Report Card Sequence
```mermaid
sequenceDiagram
    participant SP as Student/Parent UI
    participant MW as Auth + Ownership
    participant E as ExamsService
    participant DB as MySQL (marks, exam_subjects)

    SP->>MW: GET /api/exams/:id/student/:studentId/report-card.pdf
    MW->>E: assertCanAccessStudent(user, studentId)
    E->>DB: Fetch class marks & exam_subjects
    E->>E: Calculate percentage, O-F grade, pass/fail & rank
    E->>E: Render A4 PDF via PDFKit
    E-->>SP: 200 application/pdf stream
```

### 12.4 Activity Diagram (Attendance & Defaulter Workflow)
```mermaid
flowchart TD
    Start([Start]) --> Select["Teacher selects Assigned Section & Date"]
    Select --> FutureCheck{"Is Date > Today?"}
    FutureCheck -- Yes --> ErrFuture["Reject 400: Future date prohibited"]
    FutureCheck -- No --> RoleCheck{"Is User Teacher & Date > 2 days old?"}
    RoleCheck -- Yes --> ErrWindow["Reject 403: 2-day edit window expired"]
    RoleCheck -- No --> Mark["Mark All Present / Toggle Absent, Late, Excused"]
    Mark --> Tx["Save inside MySQL ACID Transaction"]
    Tx --> Audit["Write Audit Log"]
    Audit --> Calc["Update Student % & Defaulters (<75%)"]
    Calc --> End([End])
```

---

## 13. Data Dictionary (20 Tables)

| # | Table Name | Purpose | Primary Key | Key Columns & Constraints |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `users` | Auth credentials & roles | `id` | `email` (UNIQUE), `password_hash`, `role` (ENUM), `is_active` |
| 2 | `academic_sessions` | Academic years | `id` | `name` (UNIQUE), `start_date`, `end_date` (`CHECK end > start`), `is_current` |
| 3 | `classes` | Programs / semesters | `id` | `session_id` (FK), `code` (`UNIQUE(session_id, code)`), `is_active` |
| 4 | `sections` | Class divisions | `id` | `class_id` (FK CASCADE), `name` (`UNIQUE(class_id, name)`), `capacity` (`CHECK > 0`) |
| 5 | `subjects` | Course catalog | `id` | `code` (UNIQUE), `name`, `credits` (`CHECK > 0`) |
| 6 | `class_subjects` | Curriculum mapping | `id` | `class_id` (FK), `subject_id` (FK), `UNIQUE(class_id, subject_id)` |
| 7 | `students` | Student profiles | `id` | `user_id` (FK UNIQUE), `admission_no` (UNIQUE), `roll_no`, `class_id`, `section_id` |
| 8 | `guardians` | Parent profiles | `id` | `user_id` (FK UNIQUE), `occupation`, `address` |
| 9 | `student_guardian` | M:N student-parent link | `id` | `student_id` (FK), `guardian_id` (FK), `relationship`, `UNIQUE(student_id, guardian_id)` |
| 10 | `teachers` | Faculty profiles | `id` | `user_id` (FK UNIQUE), `employee_code` (UNIQUE), `department`, `qualification` |
| 11 | `teacher_assignments` | Faculty ownership map | `id` | `teacher_id`, `class_id`, `section_id`, `subject_id`, `UNIQUE(section_id, subject_id)` |
| 12 | `attendance` | Daily attendance records | `id` | `student_id`, `attendance_date`, `status` (ENUM), `UNIQUE(student_id, attendance_date)` |
| 13 | `timetable` | Weekly period schedule | `id` | `UNIQUE(section_id, day_of_week, period_number)`, `UNIQUE(teacher_id, day_of_week, period_number)` |
| 14 | `assignments` | Coursework tasks | `id` | `class_id`, `section_id`, `subject_id`, `teacher_id`, `due_date`, `max_marks` |
| 15 | `assignment_submissions` | Student submissions | `id` | `assignment_id`, `student_id`, `submission_status` (`on_time`/`late`), `marks_obtained` |
| 16 | `exams` | Examination events | `id` | `session_id` (FK), `exam_type`, `start_date`, `end_date` (`CHECK end >= start`) |
| 17 | `exam_subjects` | Subject exam schedule | `id` | `exam_id`, `class_id`, `subject_id`, `max_marks`, `pass_marks`, `UNIQUE(exam_id, class_id, subject_id)` |
| 18 | `marks` | Student exam scores | `id` | `exam_subject_id`, `student_id`, `marks_obtained` (`CHECK >= 0`), `UNIQUE(exam_subject_id, student_id)` |
| 19 | `announcements` | Targeted notices | `id` | `target_type` (`all`/`role`/`class`), `target_role`, `target_class_id`, `expires_at` |
| 20 | `audit_logs` | Security & edit trail | `id` | `user_id` (FK SET NULL), `action`, `entity_type`, `entity_id`, `details` (JSON), `ip_address` |

---

## 14. Database Normalization (1NF to 3NF with Example)
Consider an unnormalized student & exam record:
`StudentRecord(admission_no, student_name, guardian_name, guardian_phone, subjects_marks="CS101:94, CS102:88", class_name, session_name)`

1. **First Normal Form (1NF — Atomic Values, No Repeating Groups):**
   Split multi-valued `subjects_marks` and multi-guardian fields into atomic rows:
   - `Students(student_id, admission_no, student_name, class_id, session_name)`
   - `Marks(mark_id, student_id, subject_code, subject_name, marks_obtained)`
2. **Second Normal Form (2NF — Remove Partial Dependencies on Composite Keys):**
   In `Marks` with composite key `(student_id, subject_id)`, `subject_name` depends only on `subject_id` (partial dependency), and `student_name` depends only on `student_id`.
   - Extract `Subjects(subject_id, code, name, credits)` and `Students(student_id, user_id, admission_no, ...)` so non-key attributes depend on the full primary key.
3. **Third Normal Form (3NF — Remove Transitive Dependencies):**
   In `Students(student_id, class_id, session_id, session_name)`, `session_name` depends transitively on `student_id -> class_id -> session_id -> session_name`.
   - Extract `academic_sessions(id, name, start_date, end_date)` and `classes(id, session_id, name, code)`.
   - Extract authentication attributes (`email`, `password_hash`, `role`) into `users`, and M:N parent relationships into `guardians` + `student_guardian`. Every non-key column in all 20 tables depends strictly on the key, the whole key, and nothing but the key.

---

## 15. Test Plan & Actual Test Results

### 15.1 Automated Jest + Supertest Suite (`npm test`)
Executed on **2026-12-16** (`jest --runInBand --forceExit`) — **6/6 Test Suites Passed, 31/31 Tests Passed**.

| Test ID | Suite | Scenario Tested | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| TC-01 | `auth.test.js` | `GET /api/health` | 200 OK & DB connected | 200 OK (91 ms) | PASS |
| TC-02 | `auth.test.js` | Unknown route returns 404 envelope | 404 `{success:false}` | 404 JSON envelope | PASS |
| TC-03 | `auth.test.js` | Admin login valid credentials, no hash leaked | 200 + JWT, no `password_hash` | 200 + JWT, hash omitted | PASS |
| TC-04 | `auth.test.js` | Wrong password logs `LOGIN_FAILED` audit | 401 + `audit_logs` insert | 401 + audit verified | PASS |
| TC-05 | `auth.test.js` | `/api/auth/me` without Bearer token | 401 Unauthorized | 401 Unauthorized | PASS |
| TC-06 | `auth.test.js` | Parent `/me` returns linked children | 200 + `children[]` | 200 + 1 child returned | PASS |
| TC-07 | `auth.test.js` | Student accessing `/api/users` | 403 Forbidden | 403 Forbidden | PASS |
| TC-08 | `auth.test.js` | Admin creates user safely | 201 Created, no hash | 201 Created | PASS |
| TC-09 | `auth.test.js` | Login rate limiter (>5/min/IP) | 429 Too Many Requests | 429 after 5 attempts | PASS |
| TC-10 | `core.test.js` | Fetch classes list | 200 + classes array | 200 + `MCA-S1` | PASS |
| TC-11 | `core.test.js` | Student accessing another student profile | 403 Forbidden | 403 Forbidden | PASS |
| TC-12 | `core.test.js` | CSV bulk import (1 valid, 2 invalid rows) | 200 `{created:1, failed:2}` | 200 `{created:1, failed:2}` | PASS |
| TC-13 | `core.test.js` | Teacher viewing another teacher workload | 403 Forbidden | 403 Forbidden | PASS |
| TC-14 | `attendance.test.js` | Future attendance date rejected | 400 Bad Request | 400 Rejected | PASS |
| TC-15 | `attendance.test.js` | Teacher edit >2 days rejected | 403 Forbidden | 403 Rejected | PASS |
| TC-16 | `attendance.test.js` | Admin marks older dates transactionally | 200 `{savedCount:2}` | 200 `{savedCount:2}` | PASS |
| TC-17 | `attendance.test.js` | Student attendance percentage calculation | 200 `{percentage:75}` | 200 `{percentage:75}` | PASS |
| TC-18 | `attendance.test.js` | Defaulters list (`<75%`) | 200 + defaulter rows | 200 + Kabir (60%) | PASS |
| TC-19 | `timetable_assignments.test.js` | Section slot clash detection | 409 Conflict | 409 Conflict | PASS |
| TC-20 | `timetable_assignments.test.js` | Teacher double-booking clash detection | 409 Conflict | 409 Conflict | PASS |
| TC-21 | `timetable_assignments.test.js` | Submission past due date marked `late` | 200 `{submissionStatus:'late'}` | 200 `'late'` | PASS |
| TC-22 | `timetable_assignments.test.js` | Grading marks > `max_marks` rejected | 400 Bad Request | 400 Rejected | PASS |
| TC-23 | `exams.test.js` | Grade boundary mapping (`O` to `F`) | Exact grade letters | All 7 boundaries match | PASS |
| TC-24 | `exams.test.js` | Exam marks > `max_marks` rejected | 400 Bad Request | 400 Rejected | PASS |
| TC-25 | `exams.test.js` | Result computation & dense class rank | Rank 1 (`O`), Rank 2 (`A`), `FAIL` (`null`) | Exact match | PASS |
| TC-26 | `exams.test.js` | Student PDF report card stream | 200 `application/pdf` (`%PDF`) | Valid `%PDF` buffer | PASS |
| TC-27 | `exams.test.js` | Exam results CSV export | 200 `text/csv` | Valid CSV | PASS |
| TC-28 | `reports_dashboard_audit.test.js` | Admin publishes announcement | 201 Created | 201 Created | PASS |
| TC-29 | `reports_dashboard_audit.test.js` | Admin dashboard KPIs & charts | 200 `{totalStudents:30}` | 200 `{totalStudents:30}` | PASS |
| TC-30 | `reports_dashboard_audit.test.js` | Defaulters CSV report export | 200 `text/csv` | Valid CSV | PASS |
| TC-31 | `reports_dashboard_audit.test.js` | Audit logs RBAC (Teacher 403, Admin 200) | 403 / 200 | 403 / 200 | PASS |

### 15.2 Live End-to-End Integration Verification (Real Database + Live Servers)
Executed against running Express (`:5000`), Vite (`:5173`), and live seeded MySQL/TiDB cluster:
- `GET /api/health` -> **200** (`database: "connected"`)
- Admin login + Dashboard + Defaulters -> **200** (`Students: 30`, `Defaulters: 4`)
- Teacher login + Assigned Classes + Attendance Sheet -> **200** (`Assigned: 4`, `Sheet rows: 5`)
- Student login + Dashboard + PDF Report Card -> **200** (`Attendance%: 95`, `PDF bytes: 2257`)
- Parent login + `/me` + Child Dashboard + Unlinked Student Ownership Check -> **200** (`Linked children: 2`, `Active child: Aarav Patel`), unlinked `/students/2` -> **403 Forbidden**
- Frontend Vite Server (`http://127.0.0.1:5173/`) -> **200 OK**, Production build (`npm run build`) -> **Passed** (`dist/` built cleanly).

---

## 16. Screenshot Checklist (For Final Bound Report)
Capture and attach screenshots of the following screens while running `start.bat`:
1. Login Page (with Quick Demo Fill options)
2. Admin Dashboard (KPI cards + Recharts attendance & class charts)
3. Admin Students Page + Bulk CSV Import Report modal
4. Admin Timetable Builder (including a `409` clash toast demonstration)
5. Admin Reports Page (Attendance / Defaulters `<75%` / Results) + Audit Logs Viewer
6. Teacher Attendance Grid ("Mark All Present" & status buttons)
7. Teacher Assignments Grading Modal & Marks Entry Sheet
8. Student Attendance Calendar (`%` summary + color-coded grid)
9. Student Results Page & Downloaded PDF Report Card
10. Parent Portal showing Header Child Switcher toggling between linked children

---

## 17. User Manual (Per Role)
- **Admin:** Sign in (`admin@edutrack.edu` / `Demo@123`). Configure academic sessions/classes/sections/subjects under *Academics*, admit students or import CSV under *Students*, assign faculty under *Teacher Assignments*, build clash-free schedules under *Timetable*, schedule *Exams*, publish *Announcements*, export CSV/PDF under *Reports*, manage accounts under *Users*, and inspect *Audit Logs*.
- **Teacher:** Sign in (`teacher1@edutrack.edu` / `Demo@123`). View assigned rosters under *My Classes*, mark daily attendance under *Attendance Grid* (within 2 days), create & grade coursework under *Assignments*, enter exam scores under *Marks Entry*, and view personal *Timetable*.
- **Student:** Sign in (`student1@edutrack.edu` / `Demo@123`). Track attendance percentage & monthly calendar, check class *Timetable*, submit assignments (text/GitHub URL), view subject-wise results & download PDF Report Cards, and read *Announcements*.
- **Parent:** Sign in (`parent1@edutrack.edu` / `Demo@123`). Use the top-right **Child Switcher** dropdown to switch between linked children and inspect their attendance calendar, timetable, assignments, PDF report cards, and circulars.

---

## 18. Security Measures Implemented
- **Password Hashing:** `bcrypt` with 10 salt rounds; password hashes are never included in API JSON responses.
- **Stateless JWT Auth:** Signed HS256 JWT tokens with strict `1h` expiration and automatic 401 logout on the frontend.
- **RBAC + Ownership Layer:** Route-level `authorize(...roles)` plus service-layer `ownership.service.js` verifying `teacher_assignments`, `student_guardian`, and `user_id`.
- **SQL Injection Prevention:** 100% parameterized queries (`?` placeholders via `mysql2`).
- **Abuse & Header Hardening:** `helmet` HTTP headers, restricted `cors`, `Joi` schema validation (`stripUnknown: true`), and `5/min/IP` login rate limiting.
- **Auditability:** Failed logins, password changes, user lifecycle actions, attendance upserts, and marks edits logged to `audit_logs`.

---

## 19. Limitations
1. No automated email/SMS notification gateway (SMTP/Twilio) for absent alerts or password resets.
2. Attendance is tracked daily per section rather than period-by-period per subject.
3. No online fee billing/payment module in the current academic scope.
4. Frontend bundle (`739.69 kB` minified) can be further split via `React.lazy()` for slower networks.

---

## 20. Future Scope
- Period-wise subject attendance and biometric/QR-code classroom check-in.
- Automated email/WhatsApp alerts for `<75%` attendance defaulters and published exam results.
- Fee management & Razorpay/Stripe payment gateway integration.
- Route-based lazy loading and React Testing Library / Playwright E2E UI tests.

---

## 21. Conclusion
EduTrack successfully demonstrates how a clean MVC backend, normalized 3NF relational database, and modern React SPA can streamline academic administration across all four campus stakeholders—Admin, Faculty, Students, and Parents—while upholding strong security, data integrity, and testability standards.

---

## 22. References
1. Node.js & Express.js Official Documentation — https://expressjs.com/
2. React & React Router Documentation — https://react.dev/
3. MySQL 8.0 Reference Manual — https://dev.mysql.com/doc/
4. `mysql2`, `jsonwebtoken`, `bcrypt`, `joi`, `pdfkit`, `recharts` NPM Package Documentation.
5. Silberschatz, Korth, Sudarshan — *Database System Concepts* (Normalization 1NF–3NF).
