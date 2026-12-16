# EduTrack — Application Sitemap

```mermaid
flowchart TD
    Root["/"] --> Login["/login"]
    Root --> Protected["Protected Layout (Auth + Role Sidebar)"]

    Protected --> SharedProfile["/profile (Change Password)"]
    Protected --> Unauth["/unauthorized (403)"]
    Protected --> NotFound["* (404 Not Found)"]

    Protected --> Admin["Admin Portal (/admin/*)"]
    Admin --> ADash["/admin/dashboard"]
    Admin --> AStudents["/admin/students (+ CSV Import)"]
    Admin --> ATeachers["/admin/teachers"]
    Admin --> AAcademics["/admin/academics (Sessions/Classes/Sections/Subjects)"]
    Admin --> AAssign["/admin/teacher-assignments"]
    Admin --> ATimetable["/admin/timetable"]
    Admin --> AExams["/admin/exams"]
    Admin --> AMarks["/admin/marks"]
    Admin --> AAnnounce["/admin/announcements"]
    Admin --> AReports["/admin/reports (CSV/PDF)"]
    Admin --> AUsers["/admin/users"]
    Admin --> AAudit["/admin/audit-logs"]

    Protected --> Teacher["Teacher Portal (/teacher/*)"]
    Teacher --> TDash["/teacher/dashboard"]
    Teacher --> TClasses["/teacher/classes"]
    Teacher --> TAttend["/teacher/attendance"]
    Teacher --> TAssign["/teacher/assignments"]
    Teacher --> TMarks["/teacher/marks"]
    Teacher --> TTimetable["/teacher/timetable"]

    Protected --> Student["Student Portal (/student/*)"]
    Student --> SDash["/student/dashboard"]
    Student --> SAttend["/student/attendance"]
    Student --> STimetable["/student/timetable"]
    Student --> SAssign["/student/assignments"]
    Student --> SResults["/student/results (PDF Report Card)"]
    Student --> SAnnounce["/student/announcements"]

    Protected --> Parent["Parent Portal (/parent/* + Child Switcher)"]
    Parent --> PDash["/parent/dashboard"]
    Parent --> PAttend["/parent/attendance"]
    Parent --> PTimetable["/parent/timetable"]
    Parent --> PAssign["/parent/assignments"]
    Parent --> PResults["/parent/results (PDF Report Card)"]
    Parent --> PAnnounce["/parent/announcements"]
```
