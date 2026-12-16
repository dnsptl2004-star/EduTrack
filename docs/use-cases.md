# EduTrack — Use Cases

## Use Case Diagram

```mermaid
flowchart LR
    Admin((Admin))
    Teacher((Teacher))
    Student((Student))
    Parent((Parent))

    Admin --> UC1["Manage Users & Roles"]
    Admin --> UC2["Admit Students & CSV Import"]
    Admin --> UC3["Configure Academic Structure"]
    Admin --> UC4["Build Clash-Free Timetable"]
    Admin --> UC5["Schedule Exams & View Reports"]
    Admin --> UC6["Publish Announcements & View Audit Logs"]

    Teacher --> UC7["Mark Attendance (2-day window)"]
    Teacher --> UC8["Create & Grade Assignments"]
    Teacher --> UC9["Enter Subject Marks"]
    Teacher --> UC10["View Assigned Classes & Timetable"]

    Student --> UC11["View Attendance % & Calendar"]
    Student --> UC12["Submit Assignments"]
    Student --> UC13["View Results & Download Report Card PDF"]

    Parent --> UC14["Switch Linked Child"]
    Parent --> UC11
    Parent --> UC13
    Parent --> UC15["View Child Timetable & Announcements"]
```

## Detailed Use Case Specifications
- **UC-01 Authenticate & Manage Profile:** User logs in with email and password; backend verifies bcrypt hash, issues 1-hour JWT, logs failed attempts to `audit_logs`.
- **UC-02 Bulk Import Students (CSV):** Admin uploads or submits CSV text/file; backend validates each row in a transaction-safe manner, creates user + student + optional guardian links, and returns `{ createdCount, failedCount, errors }`.
- **UC-03 Mark Class Attendance:** Teacher selects class, section, and date (not future, within 2 days for teachers). Marks all or individual students (`present`, `absent`, `late`, `excused`) via transactional upsert. Audit log records edits.
- **UC-04 Build Timetable with Clash Detection:** Admin adds period slot `(section_id, day_of_week, period_number, subject_id, teacher_id)`. Service checks both section clash and teacher clash before insert/update.
- **UC-05 Assignment Submission & Grading:** Teacher posts assignment with due date; student submits text or link (auto-marked `on_time` or `late`); teacher grades (`0..max_marks`) with feedback.
- **UC-06 Exam Marks, Rank & Report Card PDF:** Teacher/Admin enters marks `<= max_marks`; backend calculates percentage, grade (`O` to `F`), pass/fail, and dense rank per class/section; student/parent downloads PDF report card.
- **UC-07 Defaulters & Academic Reports:** Admin/Teacher queries students with `< 75%` attendance; Admin exports attendance, results, and defaulters as CSV or PDF.
