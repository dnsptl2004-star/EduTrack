# EduTrack — System Architecture & UML Diagrams

## 1. Three-Tier Architecture Diagram

```mermaid
flowchart LR
    Browser["Client Browser (React 18 + Vite + Tailwind + Recharts)"] -->|HTTPS / REST JSON + JWT| Express["Node.js + Express API Server (Helmet, CORS, Rate Limit, Joi)"]
    Express -->|MVC Routes & Controllers| Services["Business & Ownership Service Layer (Transactions, PDFKit, json2csv)"]
    Services -->|Parameterized SQL via mysql2| MySQL[("MySQL 8 / TiDB Database (20 Normalized 3NF Tables)")]
```

## 2. Database Entity-Relationship (ER) Summary

```mermaid
erDiagram
    users ||--o| students : "has student profile"
    users ||--o| teachers : "has teacher profile"
    users ||--o| guardians : "has guardian profile"
    academic_sessions ||--|{ classes : "contains"
    classes ||--|{ sections : "divides into"
    classes ||--|{ class_subjects : "maps"
    subjects ||--|{ class_subjects : "included in"
    students }o--|| classes : "enrolled in"
    students }o--|| sections : "assigned to"
    students ||--|{ student_guardian : "linked"
    guardians ||--|{ student_guardian : "links"
    teachers ||--|{ teacher_assignments : "assigned"
    sections ||--|{ teacher_assignments : "has"
    subjects ||--|{ teacher_assignments : "taught in"
    students ||--|{ attendance : "tracks"
    sections ||--|{ timetable : "schedules"
    teachers ||--|{ timetable : "teaches"
    assignments ||--|{ assignment_submissions : "receives"
    exams ||--|{ exam_subjects : "includes"
    exam_subjects ||--|{ marks : "records"
    students ||--|{ marks : "scores"
```
