import csv
import datetime
import io
from django.http import HttpResponse
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.pdfgen import canvas
from rest_framework.views import APIView

from apps.operations.views import get_defaulters_data, get_student_attendance_data
from core.audit import get_client_ip, list_audit_logs, log_audit
from core.db import execute, query, with_transaction
from core.exceptions import ApiError
from core.grades import calculate_grade
from core.ownership import (
    assert_can_access_student,
    assert_parent_owns_student,
    assert_teacher_owns_section,
    get_guardian_by_user,
    get_student_by_user,
    get_teacher_by_user,
)
from core.permissions import require_roles
from core.response import api_response


def _compute_exam_results(exam_id, filters=None):
    filters = filters or {}
    exams = query('SELECT * FROM exams WHERE id = %s AND is_active = 1 LIMIT 1', [exam_id])
    if not exams:
        raise ApiError(404, 'Exam not found')

    where = ['es.exam_id = %s', 'st.is_active = 1']
    params = [exam_id]
    if filters.get('classId'):
        where.append('st.class_id = %s')
        params.append(int(filters['classId']))
    if filters.get('sectionId'):
        where.append('st.section_id = %s')
        params.append(int(filters['sectionId']))

    raw = query(
        f'''SELECT st.id AS student_id, u.full_name, st.admission_no, st.roll_no,
                   st.class_id, c.name AS class_name, st.section_id, sec.name AS section_name,
                   sub.id AS subject_id, sub.code AS subject_code, sub.name AS subject_name,
                   es.max_marks, es.pass_marks, m.marks_obtained, m.remarks
            FROM marks m
            JOIN exam_subjects es ON es.id = m.exam_subject_id
            JOIN subjects sub ON sub.id = es.subject_id
            JOIN students st ON st.id = m.student_id
            JOIN users u ON u.id = st.user_id
            JOIN classes c ON c.id = st.class_id
            JOIN sections sec ON sec.id = st.section_id
            WHERE {' AND '.join(where)}
            ORDER BY st.class_id, st.section_id, st.roll_no, sub.code''',
        params,
    )

    student_map = {}
    for r in raw:
        sid = r['student_id']
        if sid not in student_map:
            student_map[sid] = {
                'student_id': sid,
                'full_name': r['full_name'],
                'admission_no': r['admission_no'],
                'roll_no': r['roll_no'],
                'class_id': r['class_id'],
                'class_name': r['class_name'],
                'section_id': r['section_id'],
                'section_name': r['section_name'],
                'subjects': [],
                'totalObtained': 0.0,
                'totalMax': 0.0,
                'passedAll': True,
            }
        entry = student_map[sid]
        obtained = float(r['marks_obtained'])
        max_m = float(r['max_marks'])
        pass_m = float(r['pass_marks'])
        sub_pct = (obtained / max_m) * 100 if max_m > 0 else 0.0
        is_pass = obtained >= pass_m
        if not is_pass:
            entry['passedAll'] = False
        entry['totalObtained'] += obtained
        entry['totalMax'] += max_m
        entry['subjects'].append({
            'subject_id': r['subject_id'],
            'subject_code': r['subject_code'],
            'subject_name': r['subject_name'],
            'max_marks': max_m,
            'pass_marks': pass_m,
            'marks_obtained': obtained,
            'percentage': round(sub_pct, 2),
            'grade': calculate_grade(sub_pct),
            'status': 'PASS' if is_pass else 'FAIL',
            'remarks': r['remarks'],
        })

    results = []
    for s in student_map.values():
        pct = round((s['totalObtained'] / s['totalMax']) * 100, 2) if s['totalMax'] > 0 else 0.0
        s['totalObtained'] = round(s['totalObtained'], 2)
        s['totalMax'] = round(s['totalMax'], 2)
        s['percentage'] = pct
        s['grade'] = calculate_grade(pct) if s['passedAll'] else 'F'
        s['result'] = 'PASS' if s['passedAll'] else 'FAIL'
        s['rank'] = None
        results.append(s)

    results.sort(key=lambda x: x['percentage'], reverse=True)
    class_ranks = {}
    for r in results:
        key = r['class_id']
        st = class_ranks.get(key, {'count': 0, 'lastPct': None, 'rank': 0})
        st['count'] += 1
        if st['lastPct'] != r['percentage']:
            st['rank'] = st['count']
            st['lastPct'] = r['percentage']
        r['rank'] = st['rank'] if r['result'] == 'PASS' else None
        class_ranks[key] = st

    return {'exam': exams[0], 'results': results}


def _get_student_exam_result(user, exam_id, student_id):
    student = assert_can_access_student(user, student_id)
    computed = _compute_exam_results(exam_id, {'classId': student['class_id']})
    rec = next((r for r in computed['results'] if int(r['student_id']) == int(student_id)), None)
    if not rec:
        raise ApiError(404, 'No marks published yet for this student in the selected exam')
    return {'exam': computed['exam'], 'result': rec}


def _list_announcements(user, include_expired=False):
    where = ['a.is_active = 1']
    params = []
    if user.role != 'admin' or not include_expired:
        where.append('(a.expires_at IS NULL OR a.expires_at >= CURRENT_TIMESTAMP)')

    if user.role == 'teacher':
        where.append("(a.target_type = 'all' OR (a.target_type = 'role' AND a.target_role = 'teacher'))")
    elif user.role == 'student':
        st = get_student_by_user(user.id)
        where.append("(a.target_type = 'all' OR (a.target_type = 'role' AND a.target_role = 'student') OR (a.target_type = 'class' AND a.target_class_id = %s))")
        params.append(st['class_id'])
    elif user.role == 'parent':
        g = get_guardian_by_user(user.id)
        where.append(
            """(a.target_type = 'all'
                OR (a.target_type = 'role' AND a.target_role = 'parent')
                OR (a.target_type = 'class' AND a.target_class_id IN (
                    SELECT s.class_id FROM student_guardian sg JOIN students s ON s.id = sg.student_id WHERE sg.guardian_id = %s
                )))"""
        )
        params.append(g['id'])

    return query(
        f'''SELECT a.*, u.full_name AS created_by_name, c.name AS target_class_name
            FROM announcements a
            JOIN users u ON u.id = a.created_by
            LEFT JOIN classes c ON c.id = a.target_class_id
            WHERE {' AND '.join(where)}
            ORDER BY a.created_at DESC''',
        params,
    )


# --- Exams ---
class ExamsView(APIView):
    def get(self, request):
        where, params = ['e.is_active = 1'], []
        if request.query_params.get('sessionId'):
            where.append('e.session_id = %s')
            params.append(int(request.query_params['sessionId']))
        exams = query(
            f'''SELECT e.*, s.name AS session_name FROM exams e
                JOIN academic_sessions s ON s.id = e.session_id
                WHERE {' AND '.join(where)} ORDER BY e.start_date DESC''',
            params,
        )
        exam_ids = [e['id'] for e in exams]
        by_exam = {}
        if exam_ids:
            placeholders = ','.join(['%s'] * len(exam_ids))
            subs = query(
                f'''SELECT es.*, c.name AS class_name, sub.code AS subject_code, sub.name AS subject_name
                    FROM exam_subjects es
                    JOIN classes c ON c.id = es.class_id
                    JOIN subjects sub ON sub.id = es.subject_id
                    WHERE es.exam_id IN ({placeholders}) ORDER BY es.exam_date ASC''',
                exam_ids,
            )
            for s in subs:
                by_exam.setdefault(s['exam_id'], []).append(s)

        for e in exams:
            e['is_published'] = bool(e['is_published'])
            e['subjects'] = by_exam.get(e['id'], [])
        return api_response('Exams fetched successfully', exams)

    def post(self, request):
        if request.user.role != 'admin':
            raise ApiError(403, 'Only administrators can create exams')
        d = request.data
        eid, _ = execute(
            'INSERT INTO exams (session_id, name, exam_type, start_date, end_date, is_published, is_active) VALUES (%s, %s, %s, %s, %s, %s, 1)',
            [d['sessionId'], d['name'], d.get('examType', 'mid_term'), d['startDate'], d['endDate'], 1 if d.get('isPublished', True) else 0],
        )
        log_audit(request.user.id, 'EXAM_CREATED', 'exams', eid, {'name': d['name']}, get_client_ip(request))
        return api_response('Exam created successfully', query('SELECT * FROM exams WHERE id = %s LIMIT 1', [eid])[0], 201)


class ExamDetailView(APIView):
    permission_classes = [require_roles('admin')]

    def put(self, request, exam_id):
        if not query('SELECT id FROM exams WHERE id = %s AND is_active = 1 LIMIT 1', [exam_id]):
            raise ApiError(404, 'Exam not found')
        d = request.data
        execute(
            'UPDATE exams SET name = %s, exam_type = %s, start_date = %s, end_date = %s WHERE id = %s',
            [d['name'], d.get('examType', 'mid_term'), d['startDate'], d['endDate'], exam_id],
        )
        log_audit(request.user.id, 'EXAM_UPDATED', 'exams', exam_id, {'name': d['name']}, get_client_ip(request))
        return api_response('Exam updated successfully', query('SELECT * FROM exams WHERE id = %s LIMIT 1', [exam_id])[0])

    def delete(self, request, exam_id):
        if not query('SELECT id FROM exams WHERE id = %s AND is_active = 1 LIMIT 1', [exam_id]):
            raise ApiError(404, 'Exam not found')
        with with_transaction():
            execute('DELETE FROM marks WHERE exam_subject_id IN (SELECT id FROM exam_subjects WHERE exam_id = %s)', [exam_id])
            execute('DELETE FROM exam_subjects WHERE exam_id = %s', [exam_id])
            execute('DELETE FROM exams WHERE id = %s', [exam_id])
        log_audit(request.user.id, 'EXAM_DELETED', 'exams', exam_id, None, get_client_ip(request))
        return api_response('Exam removed permanently')


class ExamSubjectsView(APIView):
    permission_classes = [require_roles('admin')]

    def post(self, request, exam_id):
        if not query('SELECT id FROM exams WHERE id = %s AND is_active = 1 LIMIT 1', [exam_id]):
            raise ApiError(404, 'Exam not found')
        d = request.data
        execute(
            '''INSERT INTO exam_subjects (exam_id, class_id, subject_id, exam_date, max_marks, pass_marks)
               VALUES (%s, %s, %s, %s, %s, %s)
               ON CONFLICT(exam_id, class_id, subject_id) DO UPDATE SET exam_date = excluded.exam_date, max_marks = excluded.max_marks, pass_marks = excluded.pass_marks''',
            [exam_id, d['classId'], d['subjectId'], d['examDate'], d.get('maxMarks', 100), d.get('passMarks', 40)],
        )
        log_audit(request.user.id, 'EXAM_SUBJECT_ADDED', 'exam_subjects', f"{exam_id}:{d['classId']}:{d['subjectId']}", d, get_client_ip(request))
        return api_response('Exam subject scheduled', {'examId': exam_id, **d}, 201)


class ExamMarksSheetView(APIView):
    permission_classes = [require_roles('admin', 'teacher')]

    def get(self, request, exam_id):
        section_id = request.query_params.get('sectionId')
        subject_id = request.query_params.get('subjectId')
        if not section_id or not subject_id:
            raise ApiError(400, 'sectionId and subjectId are required')

        sec_rows = query('SELECT id, class_id FROM sections WHERE id = %s AND is_active = 1 LIMIT 1', [int(section_id)])
        if not sec_rows:
            raise ApiError(404, 'Section not found')
        if request.user.role == 'teacher':
            t = get_teacher_by_user(request.user.id)
            assert_teacher_owns_section(t['id'], int(section_id), int(subject_id))

        es_rows = query(
            'SELECT * FROM exam_subjects WHERE exam_id = %s AND class_id = %s AND subject_id = %s LIMIT 1',
            [exam_id, sec_rows[0]['class_id'], int(subject_id)],
        )
        if not es_rows:
            raise ApiError(404, 'Subject is not scheduled in this exam for the selected class')

        students = query(
            '''SELECT st.id AS student_id, u.full_name, st.admission_no, st.roll_no, m.marks_obtained, m.remarks
               FROM students st
               JOIN users u ON u.id = st.user_id AND u.is_active = 1
               LEFT JOIN marks m ON m.student_id = st.id AND m.exam_subject_id = %s
               WHERE st.section_id = %s AND st.is_active = 1
               ORDER BY st.roll_no ASC''',
            [es_rows[0]['id'], int(section_id)],
        )
        return api_response('Marks sheet fetched', {'examSubject': es_rows[0], 'students': students})


class ExamMarksEntryView(APIView):
    permission_classes = [require_roles('admin', 'teacher')]

    def post(self, request, exam_id):
        d = request.data
        section_id = int(d['sectionId'])
        subject_id = int(d['subjectId'])
        sec_rows = query('SELECT id, class_id FROM sections WHERE id = %s AND is_active = 1 LIMIT 1', [section_id])
        if not sec_rows:
            raise ApiError(404, 'Section not found')
        if request.user.role == 'teacher':
            t = get_teacher_by_user(request.user.id)
            assert_teacher_owns_section(t['id'], section_id, subject_id)

        es_rows = query(
            'SELECT * FROM exam_subjects WHERE exam_id = %s AND class_id = %s AND subject_id = %s LIMIT 1',
            [exam_id, sec_rows[0]['class_id'], subject_id],
        )
        if not es_rows:
            raise ApiError(404, 'Subject is not scheduled in this exam for this class')
        es = es_rows[0]
        max_m = float(es['max_marks'])

        marks_list = d.get('marks') or []
        for row in marks_list:
            val = float(row['marksObtained'])
            if val < 0 or val > max_m:
                raise ApiError(400, f"Marks for student {row['studentId']} must be between 0 and {max_m}")

        with with_transaction():
            for row in marks_list:
                execute(
                    '''INSERT INTO marks (exam_subject_id, student_id, marks_obtained, remarks, entered_by)
                       VALUES (%s, %s, %s, %s, %s)
                       ON CONFLICT(exam_subject_id, student_id) DO UPDATE SET marks_obtained = excluded.marks_obtained, remarks = excluded.remarks, entered_by = excluded.entered_by''',
                    [es['id'], row['studentId'], row['marksObtained'], row.get('remarks') or None, request.user.id],
                )

        log_audit(
            request.user.id,
            'MARKS_UPDATED',
            'marks',
            f"exam:{exam_id}:es:{es['id']}",
            {'examId': exam_id, 'sectionId': section_id, 'subjectId': subject_id, 'count': len(marks_list)},
            get_client_ip(request),
        )
        return api_response('Marks saved successfully', {'examSubjectId': es['id'], 'savedCount': len(marks_list)})


class ExamMarkDeleteView(APIView):
    permission_classes = [require_roles('admin')]

    def delete(self, request, exam_id, student_id):
        execute(
            'DELETE FROM marks WHERE student_id = %s AND exam_subject_id IN (SELECT id FROM exam_subjects WHERE exam_id = %s)',
            [student_id, exam_id],
        )
        log_audit(request.user.id, 'MARKS_DELETED', 'marks', f'exam:{exam_id}:student:{student_id}', None, get_client_ip(request))
        return api_response('Student marks removed for this exam')


class ExamResultsView(APIView):
    permission_classes = [require_roles('admin', 'teacher')]

    def get(self, request, exam_id):
        return api_response('Exam results computed', _compute_exam_results(exam_id, request.query_params))


class ExamResultsCsvView(APIView):
    permission_classes = [require_roles('admin', 'teacher')]

    def get(self, request, exam_id):
        computed = _compute_exam_results(exam_id, request.query_params)
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(['admission_no', 'roll_no', 'full_name', 'class_name', 'section_name', 'total_obtained', 'total_max', 'percentage', 'grade', 'result', 'rank'])
        for r in computed['results']:
            writer.writerow([
                r['admission_no'], r['roll_no'], r['full_name'], r['class_name'], r['section_name'],
                r['totalObtained'], r['totalMax'], r['percentage'], r['grade'], r['result'], r['rank'] or '-',
            ])
        resp = HttpResponse(buf.getvalue(), content_type='text/csv')
        resp['Content-Disposition'] = f'attachment; filename="exam-{exam_id}-results.csv"'
        return resp


class StudentExamResultView(APIView):
    def get(self, request, exam_id, student_id):
        return api_response('Student exam result fetched', _get_student_exam_result(request.user, exam_id, student_id))


class StudentReportCardPdfView(APIView):
    def get(self, request, exam_id, student_id):
        data = _get_student_exam_result(request.user, exam_id, student_id)
        exam, res = data['exam'], data['result']

        buf = io.BytesIO()
        c = canvas.Canvas(buf, pagesize=A4)
        w, h = A4

        c.setFillColor(colors.HexColor('#1E40AF'))
        c.rect(45, h - 102, 505, 62, fill=1, stroke=0)
        c.setFillColor(colors.white)
        c.setFont('Helvetica-Bold', 18)
        c.drawString(60, h - 68, 'EDUTRACK ACADEMIC PORTAL')
        c.setFont('Helvetica', 10)
        c.drawString(60, h - 88, 'Official Student Examination Report Card')

        c.setFillColor(colors.HexColor('#111827'))
        c.setFont('Helvetica-Bold', 13)
        c.drawCentredString(w / 2, h - 130, str(exam['name']))
        c.setFillColor(colors.HexColor('#4B5563'))
        c.setFont('Helvetica', 9)
        c.drawCentredString(w / 2, h - 145, f"Exam Period: {exam['start_date']} to {exam['end_date']}")

        y_box = h - 215
        c.setStrokeColor(colors.HexColor('#CBD5E1'))
        c.rect(45, y_box, 505, 55, fill=0, stroke=1)
        c.setFillColor(colors.HexColor('#111827'))
        c.setFont('Helvetica', 9.5)
        c.drawString(58, y_box + 36, f"Student Name: {res['full_name']}")
        c.drawString(320, y_box + 36, f"Admission No: {res['admission_no']}")
        c.drawString(58, y_box + 16, f"Class / Section: {res['class_name']} - {res['section_name']}")
        c.drawString(320, y_box + 16, f"Roll No: {res['roll_no']}")

        y_tbl = y_box - 32
        c.setFillColor(colors.HexColor('#EFF6FF'))
        c.rect(45, y_tbl, 505, 22, fill=1, stroke=0)
        cols = [50, 115, 300, 355, 410, 465, 510]
        headers = ['Code', 'Subject Name', 'Max', 'Pass', 'Marks', 'Grade', 'Status']
        c.setFillColor(colors.HexColor('#1E3A8A'))
        c.setFont('Helvetica-Bold', 9)
        for x, title in zip(cols, headers):
            c.drawString(x, y_tbl + 7, title)

        y_row = y_tbl - 20
        c.setFont('Helvetica', 9)
        c.setFillColor(colors.HexColor('#111827'))
        for sub in res['subjects']:
            c.drawString(cols[0], y_row, str(sub['subject_code']))
            c.drawString(cols[1], y_row, str(sub['subject_name'])[:32])
            c.drawString(cols[2], y_row, str(sub['max_marks']))
            c.drawString(cols[3], y_row, str(sub['pass_marks']))
            c.drawString(cols[4], y_row, str(sub['marks_obtained']))
            c.drawString(cols[5], y_row, str(sub['grade']))
            c.drawString(cols[6], y_row, str(sub['status']))
            c.setStrokeColor(colors.HexColor('#E2E8F0'))
            c.line(45, y_row - 5, 550, y_row - 5)
            y_row -= 22

        y_sum = y_row - 45
        c.setFillColor(colors.HexColor('#F8FAFC'))
        c.setStrokeColor(colors.HexColor('#CBD5E1'))
        c.rect(45, y_sum, 505, 48, fill=1, stroke=1)
        c.setFillColor(colors.HexColor('#111827'))
        c.setFont('Helvetica-Bold', 9.5)
        c.drawString(58, y_sum + 28, f"Total Marks: {res['totalObtained']} / {res['totalMax']}")
        c.drawString(235, y_sum + 28, f"Percentage: {res['percentage']}%")
        c.drawString(385, y_sum + 28, f"Overall Grade: {res['grade']}")
        c.drawString(58, y_sum + 10, f"Final Result: {res['result']}")
        c.drawString(235, y_sum + 10, f"Class Rank: #{res['rank']}" if res['rank'] else 'Class Rank: N/A')

        c.showPage()
        c.save()
        resp = HttpResponse(buf.getvalue(), content_type='application/pdf')
        resp['Content-Disposition'] = f'attachment; filename="report-card-exam-{exam_id}-student-{student_id}.pdf"'
        return resp


# --- Announcements ---
class AnnouncementsView(APIView):
    def get(self, request):
        include_expired = request.query_params.get('includeExpired') == 'true'
        return api_response('Announcements fetched', _list_announcements(request.user, include_expired))

    def post(self, request):
        if request.user.role != 'admin':
            raise ApiError(403, 'Only administrators can publish announcements')
        d = request.data
        t_type = d.get('targetType', 'all')
        expires = str(d['expiresAt']).replace('T', ' ')[:19] if d.get('expiresAt') else None
        aid, _ = execute(
            '''INSERT INTO announcements (title, content, target_type, target_role, target_class_id, expires_at, created_by, is_active)
               VALUES (%s, %s, %s, %s, %s, %s, %s, 1)''',
            [
                d['title'],
                d['content'],
                t_type,
                d.get('targetRole') if t_type == 'role' else None,
                d.get('targetClassId') if t_type == 'class' else None,
                expires,
                request.user.id,
            ],
        )
        log_audit(request.user.id, 'ANNOUNCEMENT_CREATED', 'announcements', aid, {'title': d['title'], 'targetType': t_type}, get_client_ip(request))
        return api_response('Announcement published', query('SELECT * FROM announcements WHERE id = %s LIMIT 1', [aid])[0], 201)


class AnnouncementDetailView(APIView):
    permission_classes = [require_roles('admin')]

    def delete(self, request, ann_id):
        if not query('SELECT id FROM announcements WHERE id = %s AND is_active = 1 LIMIT 1', [ann_id]):
            raise ApiError(404, 'Announcement not found')
        execute('UPDATE announcements SET is_active = 0 WHERE id = %s', [ann_id])
        log_audit(request.user.id, 'ANNOUNCEMENT_DELETED', 'announcements', ann_id, None, get_client_ip(request))
        return api_response('Announcement deleted')


# --- Dashboards ---
def _build_student_metrics(user, student_id):
    att_data = get_student_attendance_data(user, student_id)
    st_row = query(
        '''SELECT st.*, u.full_name, c.name AS class_name, sec.name AS section_name
           FROM students st JOIN users u ON u.id = st.user_id
           JOIN classes c ON c.id = st.class_id JOIN sections sec ON sec.id = st.section_id
           WHERE st.id = %s LIMIT 1''',
        [student_id],
    )[0]
    pending = query(
        '''SELECT a.id, a.title, a.due_date, sub.name AS subject_name
           FROM assignments a JOIN subjects sub ON sub.id = a.subject_id
           LEFT JOIN assignment_submissions s ON s.assignment_id = a.id AND s.student_id = %s
           WHERE a.section_id = %s AND a.is_active = 1 AND s.id IS NULL
           ORDER BY a.due_date ASC LIMIT 5''',
        [student_id, st_row['section_id']],
    )
    sub_marks = query(
        '''SELECT sub.code AS subjectCode, sub.name AS subjectName, m.marks_obtained AS marks, es.max_marks AS maxMarks
           FROM marks m JOIN exam_subjects es ON es.id = m.exam_subject_id
           JOIN subjects sub ON sub.id = es.subject_id
           WHERE m.student_id = %s ORDER BY sub.code ASC''',
        [student_id],
    )
    return {
        'student': st_row,
        'attendanceSummary': att_data['summary'],
        'pendingAssignments': pending,
        'subjectMarks': sub_marks,
        'announcements': _list_announcements(user)[:5],
    }


class AdminDashboardView(APIView):
    permission_classes = [require_roles('admin')]

    def get(self, request):
        counts = query(
            '''SELECT
                 (SELECT COUNT(*) FROM students WHERE is_active = 1) AS totalStudents,
                 (SELECT COUNT(*) FROM teachers WHERE is_active = 1) AS totalTeachers,
                 (SELECT COUNT(*) FROM classes WHERE is_active = 1) AS totalClasses,
                 (SELECT COUNT(*) FROM subjects WHERE is_active = 1) AS totalSubjects'''
        )[0]
        trend = query(
            '''SELECT attendance_date AS date,
                      SUM(CASE WHEN status IN ('present','late','excused') THEN 1 ELSE 0 END) AS present,
                      SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) AS absent
               FROM attendance GROUP BY attendance_date ORDER BY attendance_date DESC LIMIT 10'''
        )
        trend.reverse()
        dist = query(
            '''SELECT c.name AS className, COUNT(st.id) AS students
               FROM classes c LEFT JOIN students st ON st.class_id = c.id AND st.is_active = 1
               WHERE c.is_active = 1 GROUP BY c.id, c.name ORDER BY c.id ASC'''
        )
        defaulters = query(
            '''SELECT COUNT(*) AS cnt FROM (
                 SELECT student_id FROM attendance GROUP BY student_id
                 HAVING (SUM(CASE WHEN status IN ('present','late','excused') THEN 1 ELSE 0 END) * 100.0 / COUNT(*)) < 75
               ) d'''
        )[0]['cnt']
        return api_response('Admin dashboard loaded', {
            'kpis': {
                'totalStudents': int(counts['totalStudents'] or 0),
                'totalTeachers': int(counts['totalTeachers'] or 0),
                'totalClasses': int(counts['totalClasses'] or 0),
                'totalSubjects': int(counts['totalSubjects'] or 0),
                'defaultersCount': int(defaulters or 0),
            },
            'attendanceTrend': trend,
            'classDistribution': dist,
            'announcements': _list_announcements(request.user)[:5],
        })


class TeacherDashboardView(APIView):
    permission_classes = [require_roles('teacher')]

    def get(self, request):
        t = get_teacher_by_user(request.user.id)
        assignments = query(
            '''SELECT ta.id, c.name AS class_name, sec.name AS section_name, sub.code AS subject_code, sub.name AS subject_name,
                      (SELECT COUNT(*) FROM students st WHERE st.section_id = ta.section_id AND st.is_active = 1) AS student_count
               FROM teacher_assignments ta
               JOIN classes c ON c.id = ta.class_id JOIN sections sec ON sec.id = ta.section_id
               JOIN subjects sub ON sub.id = ta.subject_id
               WHERE ta.teacher_id = %s AND ta.is_active = 1''',
            [t['id']],
        )
        weekly = query('SELECT COUNT(*) AS weeklyPeriods FROM timetable WHERE teacher_id = %s AND is_active = 1', [t['id']])[0]['weeklyPeriods']
        pending = query(
            '''SELECT COUNT(*) AS pendingCount FROM assignment_submissions sub
               JOIN assignments a ON a.id = sub.assignment_id
               WHERE a.teacher_id = %s AND sub.marks_obtained IS NULL''',
            [t['id']],
        )[0]['pendingCount']
        sec_att = query(
            '''SELECT (c.code || '-' || sec.name) AS sectionName,
                      ROUND((SUM(CASE WHEN a.status IN ('present','late','excused') THEN 1 ELSE 0 END) * 100.0 / COUNT(a.id)), 1) AS percentage
               FROM teacher_assignments ta
               JOIN classes c ON c.id = ta.class_id JOIN sections sec ON sec.id = ta.section_id
               JOIN attendance a ON a.section_id = ta.section_id
               WHERE ta.teacher_id = %s AND ta.is_active = 1
               GROUP BY ta.section_id, c.code, sec.name''',
            [t['id']],
        )
        return api_response('Teacher dashboard loaded', {
            'teacher': t,
            'kpis': {
                'assignedSubjects': len(assignments),
                'weeklyPeriods': int(weekly or 0),
                'pendingGrading': int(pending or 0),
                'totalStudents': sum(int(a['student_count'] or 0) for a in assignments),
            },
            'assignments': assignments,
            'sectionAttendance': sec_att,
            'announcements': _list_announcements(request.user)[:5],
        })


class StudentDashboardView(APIView):
    permission_classes = [require_roles('student')]

    def get(self, request):
        st = get_student_by_user(request.user.id)
        return api_response('Student dashboard loaded', _build_student_metrics(request.user, st['id']))


class ParentDashboardView(APIView):
    permission_classes = [require_roles('parent')]

    def get(self, request):
        g = get_guardian_by_user(request.user.id)
        children = query(
            '''SELECT s.id AS student_id, u.full_name, s.admission_no, s.roll_no,
                      c.name AS class_name, sec.name AS section_name, sg.relationship
               FROM student_guardian sg
               JOIN students s ON s.id = sg.student_id AND s.is_active = 1
               JOIN users u ON u.id = s.user_id AND u.is_active = 1
               JOIN classes c ON c.id = s.class_id JOIN sections sec ON sec.id = s.section_id
               WHERE sg.guardian_id = %s ORDER BY s.id ASC''',
            [g['id']],
        )
        if not children:
            return api_response('Parent dashboard loaded', {'children': [], 'activeChild': None})
        req_id = request.query_params.get('studentId')
        target_id = int(req_id) if req_id else children[0]['student_id']
        assert_parent_owns_student(g['id'], target_id)
        return api_response('Parent dashboard loaded', {'children': children, 'activeChild': _build_student_metrics(request.user, target_id)})


# --- Reports ---
def _export_report(fmt, title, filename_base, columns, rows):
    if fmt == 'csv':
        buf = io.StringIO()
        if rows:
            writer = csv.DictWriter(buf, fieldnames=list(rows[0].keys()))
            writer.writeheader()
            writer.writerows(rows)
        resp = HttpResponse(buf.getvalue(), content_type='text/csv')
        resp['Content-Disposition'] = f'attachment; filename="{filename_base}.csv"'
        return resp

    if fmt == 'pdf':
        buf = io.BytesIO()
        c = canvas.Canvas(buf, pagesize=landscape(A4))
        w, h = landscape(A4)
        c.setFont('Helvetica-Bold', 15)
        c.setFillColor(colors.HexColor('#1E3A8A'))
        c.drawString(40, h - 45, f'EduTrack — {title}')
        c.setFont('Helvetica', 8.5)
        c.setFillColor(colors.HexColor('#64748B'))
        c.drawString(40, h - 60, f"Generated on: {datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")

        col_w = int(760 / len(columns))
        y = h - 90
        c.setFillColor(colors.HexColor('#EFF6FF'))
        c.rect(40, y, 760, 20, fill=1, stroke=0)
        c.setFillColor(colors.HexColor('#1E3A8A'))
        c.setFont('Helvetica-Bold', 8.5)
        for i, col in enumerate(columns):
            c.drawString(44 + i * col_w, y + 6, col['label'][:18])

        y -= 20
        c.setFillColor(colors.HexColor('#111827'))
        c.setFont('Helvetica', 8.5)
        for row in rows:
            if y < 45:
                c.showPage()
                y = h - 45
            for i, col in enumerate(columns):
                val = row.get(col['key'])
                c.drawString(44 + i * col_w, y, str(val if val is not None else '-')[:20])
            c.setStrokeColor(colors.HexColor('#E2E8F0'))
            c.line(40, y - 4, 800, y - 4)
            y -= 18
        c.showPage()
        c.save()
        resp = HttpResponse(buf.getvalue(), content_type='application/pdf')
        resp['Content-Disposition'] = f'attachment; filename="{filename_base}.pdf"'
        return resp

    return api_response(f'{title} generated', rows)


class AttendanceReportView(APIView):
    permission_classes = [require_roles('admin', 'teacher')]

    def get(self, request):
        where, params = ['st.is_active = 1', 'u.is_active = 1'], []
        if request.user.role == 'teacher':
            t = get_teacher_by_user(request.user.id)
            where.append('st.section_id IN (SELECT DISTINCT section_id FROM teacher_assignments WHERE teacher_id = %s AND is_active = 1)')
            params.append(t['id'])
        if request.query_params.get('classId'):
            where.append('st.class_id = %s')
            params.append(int(request.query_params['classId']))
        if request.query_params.get('sectionId'):
            where.append('st.section_id = %s')
            params.append(int(request.query_params['sectionId']))
        if request.query_params.get('month'):
            where.append("strftime('%%Y-%%m', a.attendance_date) = %s")
            params.append(request.query_params['month'])

        rows = query(
            f'''SELECT st.id AS student_id, u.full_name, st.admission_no, st.roll_no,
                       c.name AS class_name, sec.name AS section_name,
                       COUNT(a.id) AS total_days,
                       SUM(CASE WHEN a.status IN ('present','late','excused') THEN 1 ELSE 0 END) AS attended_days,
                       SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) AS absent_days,
                       COALESCE(ROUND((SUM(CASE WHEN a.status IN ('present','late','excused') THEN 1 ELSE 0 END) * 100.0 / NULLIF(COUNT(a.id), 0)), 2), 0) AS percentage
                FROM students st JOIN users u ON u.id = st.user_id
                JOIN classes c ON c.id = st.class_id JOIN sections sec ON sec.id = st.section_id
                LEFT JOIN attendance a ON a.student_id = st.id
                WHERE {' AND '.join(where)}
                GROUP BY st.id, u.full_name, st.admission_no, st.roll_no, c.name, sec.name
                ORDER BY c.name, sec.name, st.roll_no''',
            params,
        )
        cols = [
            {'key': 'admission_no', 'label': 'Adm No'},
            {'key': 'full_name', 'label': 'Student Name'},
            {'key': 'class_name', 'label': 'Class'},
            {'key': 'section_name', 'label': 'Sec'},
            {'key': 'total_days', 'label': 'Total'},
            {'key': 'attended_days', 'label': 'Attended'},
            {'key': 'percentage', 'label': '%'},
        ]
        return _export_report(request.query_params.get('format'), 'Attendance Summary Report', 'attendance-report', cols, rows)


class DefaultersReportView(APIView):
    permission_classes = [require_roles('admin', 'teacher')]

    def get(self, request):
        rows = get_defaulters_data(request.user, request.query_params)
        cols = [
            {'key': 'admission_no', 'label': 'Adm No'},
            {'key': 'full_name', 'label': 'Student Name'},
            {'key': 'class_name', 'label': 'Class'},
            {'key': 'section_name', 'label': 'Sec'},
            {'key': 'total_days', 'label': 'Total'},
            {'key': 'attended_days', 'label': 'Attended'},
            {'key': 'percentage', 'label': '%'},
        ]
        return _export_report(request.query_params.get('format'), 'Attendance Defaulters Report (<75%)', 'defaulters-report', cols, rows)


class ResultsReportView(APIView):
    permission_classes = [require_roles('admin', 'teacher')]

    def get(self, request):
        exam_id = int(request.query_params.get('examId') or 1)
        computed = _compute_exam_results(exam_id, request.query_params)
        rows = [
            {
                'admission_no': r['admission_no'],
                'roll_no': r['roll_no'],
                'full_name': r['full_name'],
                'class_name': r['class_name'],
                'section_name': r['section_name'],
                'total_obtained': r['totalObtained'],
                'total_max': r['totalMax'],
                'percentage': r['percentage'],
                'grade': r['grade'],
                'result': r['result'],
                'rank': r['rank'] or '-',
            }
            for r in computed['results']
        ]
        cols = [
            {'key': 'admission_no', 'label': 'Adm No'},
            {'key': 'full_name', 'label': 'Student Name'},
            {'key': 'class_name', 'label': 'Class'},
            {'key': 'section_name', 'label': 'Sec'},
            {'key': 'total_obtained', 'label': 'Obtained'},
            {'key': 'total_max', 'label': 'Max'},
            {'key': 'percentage', 'label': '%'},
            {'key': 'grade', 'label': 'Grade'},
            {'key': 'result', 'label': 'Result'},
            {'key': 'rank', 'label': 'Rank'},
        ]
        return _export_report(request.query_params.get('format'), 'Examination Results Report', 'results-report', cols, rows)


class AuditLogsView(APIView):
    permission_classes = [require_roles('admin')]

    def get(self, request):
        return api_response('Audit logs fetched', list_audit_logs(request.query_params))
