# EduTrack — 10-Minute Viva & Live Demo Script

## Minute 0:00 – 1:30 | Project Introduction & Architecture
- Greet the panel and introduce **EduTrack — Student, Faculty & Academic Management System**.
- Briefly state the problem: fragmented spreadsheets, late `<75%` defaulter tracking, timetable clashes, and no parent portal.
- Show the tech stack: React (Vite + Tailwind + Recharts), Node.js + Express MVC, MySQL 8 (`mysql2` parameterized SQL), JWT + bcrypt + Joi + PDFKit + Jest/Supertest.
- Highlight the 3NF 20-table schema (`database/schema.sql`) and seed data (`59 users`, `30 students`, `8 teachers`, `600 attendance rows`, `160 timetable slots`).

## Minute 1:30 – 4:00 | Admin Portal Demo (`admin@edutrack.edu` / `Demo@123`)
1. Open `http://localhost:5173`, click **Admin** quick-fill, and sign in.
2. **Admin Dashboard:** Show KPIs (30 Students, 8 Teachers, 4 Classes, 4 Defaulters) and Recharts graphs.
3. **Students + CSV Bulk Import:** Filter students, view a student's linked guardian, and open **Bulk CSV Import** -> click *Load Sample CSV* -> demonstrate row-level validation & import report.
4. **Timetable Clash Detection:** Open **Timetable**, try adding a slot on Monday Period 1 for Section A or an already-busy teacher -> show the `409 Conflict` clash alert.
5. **Reports & Audit Logs:** Open **Reports** -> show *Defaulters (<75%)* -> click **Export CSV / Export PDF**. Open **Audit Logs** to show tracked security/data events.

## Minute 4:00 – 6:30 | Teacher Portal Demo (`teacher1@edutrack.edu` / `Demo@123`)
1. Logout and sign in as **Teacher**.
2. **My Classes:** Show only teacher1's 4 assigned classes/subjects (ownership filtering).
3. **Attendance Grid:** Open **Attendance Grid**, click **Mark All Present**, toggle one student *Absent*, and click **Save Attendance**. Mention the **2-day edit window** and future-date protection.
4. **Assignments & Marks Entry:** Show submission grading (`on_time`/`late`) and **Marks Entry** (mention `<= max_marks` validation).

## Minute 6:30 – 8:00 | Student Portal Demo (`student1@edutrack.edu` / `Demo@123`)
1. Sign in as **Student** (`Aarav Patel`).
2. **Dashboard & Attendance Calendar:** Show `95%` attendance and color-coded monthly calendar.
3. **Assignments:** Show assignment status (`Submitted On Time`, marks, and feedback).
4. **Results & PDF Report Card:** Open **Results & Report Card**, show `O`/`A+` grades, class rank, and click **Download Report Card PDF** to open the generated PDFKit document.

## Minute 8:00 – 9:15 | Parent Portal Demo (`parent1@edutrack.edu` / `Demo@123`)
1. Sign in as **Parent** (`parent1` is linked to 2 children).
2. Show the **Child Switcher** in the header -> switch between child 1 (`Aarav Patel`) and child 2 -> show dashboard, attendance, and results updating dynamically while unlinked students remain blocked (`403`).

## Minute 9:15 – 10:00 | Testing, Security & Wrap-Up
- Show terminal output of `npm test` (`6 suites, 31/31 tests passing`).
- Summarize security: bcrypt 10 rounds, 1h JWT, 5/min/IP login rate limit, Helmet, restricted CORS, parameterized SQL, and audit logging.
- Thank the panel and invite questions.
