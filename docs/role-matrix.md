# EduTrack — Role-Based Access Control (RBAC) Matrix

Legend: **C** = Create, **R** = Read, **U** = Update, **D** = Soft Delete / Deactivate, **Own** = Self only, **Assigned** = Assigned classes/subjects only, **Linked** = Linked children only.

| Feature / Resource | Admin | Teacher | Student | Parent |
| :--- | :---: | :---: | :---: | :---: |
| Login / Me / Change Password | R, U (Own) | R, U (Own) | R, U (Own) | R, U (Own) |
| Users (Create, Reset, Deactivate) | C, R, U, D | - | - | - |
| Academic Sessions / Classes / Sections / Subjects | C, R, U, D | R | R | R |
| Class-Subject Mapping | C, R, D | R | R | R |
| Teachers & Assignments | C, R, U, D | R (Own) | - | - |
| Teacher Workload | R (All) | R (Own) | - | - |
| Students & Guardians | C, R, U, D | R (Assigned) | R (Own) | R (Linked) |
| Student CSV Bulk Import | C | - | - | - |
| Attendance Mark / Edit | C, R, U (Anytime) | C, R, U (Assigned, <=2 days) | R (Own) | R (Linked) |
| Attendance Defaulters (<75%) | R (All) | R (Assigned) | - | - |
| Timetable | C, R, U, D | R (Own / Class) | R (Own Class) | R (Linked Class) |
| Assignments (Create / Grade) | C, R, U, D | C, R, U (Assigned) | R (Own Class) | R (Linked Class) |
| Assignment Submissions | R | R, U (Grade Assigned) | C, R (Own) | R (Linked) |
| Exams & Exam Subjects | C, R, U, D | R | R (Own Class) | R (Linked Class) |
| Marks Entry & Edit | C, R, U | C, R, U (Assigned) | - | - |
| Exam Results / Rank / PDF / CSV | R, Export | R (Assigned) | R, PDF (Own) | R, PDF (Linked) |
| Announcements | C, R, U, D | R (Targeted) | R (Targeted) | R (Targeted) |
| Reports (Attendance / Results / Defaulters) | R, Export CSV/PDF | R (Assigned) | - | - |
| Audit Logs | R | - | - | - |
