import datetime
from rest_framework.views import APIView

from core.audit import get_client_ip, log_audit
from core.db import execute, query, with_transaction
from core.exceptions import ApiError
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


# --- Attendance ---
def get_student_attendance_data(user, student_id, month=None):
    assert_can_access_student(user, student_id)
    sql = 'SELECT id, attendance_date, status, remarks FROM attendance WHERE student_id = %s'
    params = [student_id]
    if month:
        sql += " AND strftime('%%Y-%%m', attendance_date) = %s"
        params.append(month)
    sql += ' ORDER BY attendance_date DESC'
    records = query(sql, params)

    s_rows = query(
        '''SELECT COUNT(*) AS total_days,
                  SUM(CASE WHEN status IN ('present', 'late', 'excused') THEN 1 ELSE 0 END) AS attended_days,
                  SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) AS present_days,
                  SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) AS absent_days,
                  SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) AS late_days,
                  SUM(CASE WHEN status = 'excused' THEN 1 ELSE 0 END) AS excused_days
           FROM attendance WHERE student_id = %s''',
        [student_id],
    )
    s = s_rows[0] if s_rows else {}
    total_days = int(s.get('total_days') or 0)
    attended_days = int(s.get('attended_days') or 0)
    pct = round((attended_days / total_days) * 100, 2) if total_days > 0 else 0
    return {
        'summary': {
            'totalDays': total_days,
            'attendedDays': attended_days,
            'presentDays': int(s.get('present_days') or 0),
            'absentDays': int(s.get('absent_days') or 0),
            'lateDays': int(s.get('late_days') or 0),
            'excusedDays': int(s.get('excused_days') or 0),
            'percentage': pct,
        },
        'records': records,
    }


def get_defaulters_data(user, params_dict):
    try:
        threshold = min(100, max(1, float(params_dict.get('threshold') or 75)))
    except (TypeError, ValueError):
        threshold = 75
    where = ['st.is_active = 1', 'u.is_active = 1']
    params = []

    if user.role == 'teacher':
        teacher = get_teacher_by_user(user.id)
        where.append('st.section_id IN (SELECT DISTINCT section_id FROM teacher_assignments WHERE teacher_id = %s AND is_active = 1)')
        params.append(teacher['id'])
    if params_dict.get('classId'):
        where.append('st.class_id = %s')
        params.append(int(params_dict['classId']))
    if params_dict.get('sectionId'):
        where.append('st.section_id = %s')
        params.append(int(params_dict['sectionId']))

    return query(
        f'''SELECT st.id AS student_id, u.full_name, st.admission_no, st.roll_no,
                   c.name AS class_name, sec.name AS section_name,
                   COUNT(a.id) AS total_days,
                   SUM(CASE WHEN a.status IN ('present', 'late', 'excused') THEN 1 ELSE 0 END) AS attended_days,
                   ROUND((SUM(CASE WHEN a.status IN ('present', 'late', 'excused') THEN 1 ELSE 0 END) * 100.0 / COUNT(a.id)), 2) AS percentage
            FROM students st
            JOIN users u ON u.id = st.user_id
            JOIN classes c ON c.id = st.class_id
            JOIN sections sec ON sec.id = st.section_id
            JOIN attendance a ON a.student_id = st.id
            WHERE {' AND '.join(where)}
            GROUP BY st.id, u.full_name, st.admission_no, st.roll_no, c.name, sec.name
            HAVING COUNT(a.id) > 0 AND percentage < %s
            ORDER BY percentage ASC''',
        [*params, threshold],
    )


class AttendanceSheetView(APIView):
    permission_classes = [require_roles('admin', 'teacher')]

    def get(self, request):
        section_id = request.query_params.get('sectionId')
        att_date = request.query_params.get('date')
        if not section_id or not att_date:
            raise ApiError(400, 'sectionId and date are required')
        if request.user.role == 'teacher':
            teacher = get_teacher_by_user(request.user.id)
            assert_teacher_owns_section(teacher['id'], int(section_id))
        rows = query(
            '''SELECT st.id AS student_id, u.full_name, st.admission_no, st.roll_no,
                      a.status, a.remarks, a.attendance_date
               FROM students st
               JOIN users u ON u.id = st.user_id AND u.is_active = 1
               LEFT JOIN attendance a ON a.student_id = st.id AND a.attendance_date = %s
               WHERE st.section_id = %s AND st.is_active = 1
               ORDER BY st.roll_no ASC''',
            [att_date, int(section_id)],
        )
        return api_response('Attendance sheet fetched', rows)


class AttendanceBulkView(APIView):
    permission_classes = [require_roles('admin', 'teacher')]

    def post(self, request):
        d = request.data
        att_date_str = str(d.get('attendanceDate', ''))
        today = datetime.date.today()
        try:
            att_date = datetime.date.fromisoformat(att_date_str)
        except ValueError:
            raise ApiError(400, 'Invalid attendanceDate format (YYYY-MM-DD)')

        if att_date > today:
            raise ApiError(400, 'Attendance cannot be marked for future dates')

        section_id = int(d['sectionId'])
        class_id = int(d['classId'])
        if request.user.role == 'teacher':
            teacher = get_teacher_by_user(request.user.id)
            assert_teacher_owns_section(teacher['id'], section_id)
            if (today - att_date).days > 2:
                raise ApiError(403, 'Teachers can only mark or edit attendance within a 2-day window. Contact Admin.')

        if not query('SELECT id FROM sections WHERE id = %s AND class_id = %s AND is_active = 1 LIMIT 1', [section_id, class_id]):
            raise ApiError(400, 'Section does not belong to the specified class')

        records = d.get('records') or []
        if not records:
            raise ApiError(400, 'At least one attendance record is required')

        with with_transaction():
            for rec in records:
                execute(
                    '''INSERT INTO attendance (student_id, class_id, section_id, attendance_date, status, remarks, marked_by)
                       VALUES (%s, %s, %s, %s, %s, %s, %s)
                       ON CONFLICT(student_id, attendance_date) DO UPDATE SET status = excluded.status, remarks = excluded.remarks, marked_by = excluded.marked_by''',
                    [rec['studentId'], class_id, section_id, att_date_str, rec['status'], rec.get('remarks') or None, request.user.id],
                )

        log_audit(
            request.user.id,
            'ATTENDANCE_BULK_MARKED',
            'attendance',
            f'section:{section_id}',
            {'date': att_date_str, 'count': len(records)},
            get_client_ip(request),
        )
        return api_response('Attendance saved successfully', {'sectionId': section_id, 'attendanceDate': att_date_str, 'savedCount': len(records)})


class AttendanceDefaultersView(APIView):
    permission_classes = [require_roles('admin', 'teacher')]

    def get(self, request):
        return api_response('Low-attendance defaulters fetched', get_defaulters_data(request.user, request.query_params))


class StudentAttendanceView(APIView):
    def get(self, request, student_id):
        data = get_student_attendance_data(request.user, student_id, request.query_params.get('month'))
        return api_response('Student attendance fetched', data)


# --- Timetable ---
class TimetableView(APIView):
    def get(self, request):
        where = ['tt.is_active = 1']
        params = []
        u = request.user
        qp = request.query_params

        if u.role == 'student':
            st = get_student_by_user(u.id)
            where.append('tt.section_id = %s')
            params.append(st['section_id'])
        elif u.role == 'parent':
            g = get_guardian_by_user(u.id)
            if qp.get('studentId'):
                assert_parent_owns_student(g['id'], int(qp['studentId']))
                st_rows = query('SELECT section_id FROM students WHERE id = %s LIMIT 1', [int(qp['studentId'])])
                where.append('tt.section_id = %s')
                params.append(st_rows[0]['section_id'])
            else:
                where.append('tt.section_id IN (SELECT s.section_id FROM student_guardian sg JOIN students s ON s.id = sg.student_id WHERE sg.guardian_id = %s)')
                params.append(g['id'])
        elif u.role == 'teacher':
            t = get_teacher_by_user(u.id)
            if qp.get('sectionId'):
                where.append('tt.section_id = %s')
                params.append(int(qp['sectionId']))
            else:
                where.append('tt.teacher_id = %s')
                params.append(t['id'])
        else:
            if qp.get('classId'):
                where.append('tt.class_id = %s')
                params.append(int(qp['classId']))
            if qp.get('sectionId'):
                where.append('tt.section_id = %s')
                params.append(int(qp['sectionId']))
            if qp.get('teacherId'):
                where.append('tt.teacher_id = %s')
                params.append(int(qp['teacherId']))

        rows = query(
            f'''SELECT tt.id, tt.class_id, c.name AS class_name, tt.section_id, sec.name AS section_name,
                       tt.subject_id, sub.code AS subject_code, sub.name AS subject_name,
                       tt.teacher_id, u.full_name AS teacher_name,
                       tt.day_of_week, tt.period_number, tt.start_time, tt.end_time, tt.room_no
                FROM timetable tt
                JOIN classes c ON c.id = tt.class_id
                JOIN sections sec ON sec.id = tt.section_id
                JOIN subjects sub ON sub.id = tt.subject_id
                JOIN teachers t ON t.id = tt.teacher_id
                JOIN users u ON u.id = t.user_id
                WHERE {' AND '.join(where)}
                ORDER BY CASE tt.day_of_week
                    WHEN 'Monday' THEN 1 WHEN 'Tuesday' THEN 2 WHEN 'Wednesday' THEN 3
                    WHEN 'Thursday' THEN 4 WHEN 'Friday' THEN 5 WHEN 'Saturday' THEN 6 ELSE 7 END, tt.period_number ASC''',
            params,
        )
        return api_response('Timetable fetched successfully', rows)

    def post(self, request):
        if request.user.role != 'admin':
            raise ApiError(403, 'Only administrators can modify timetable')
        d = request.data
        if d['endTime'] <= d['startTime']:
            raise ApiError(400, 'End time must be after start time')

        if query(
            'SELECT id FROM timetable WHERE section_id = %s AND day_of_week = %s AND period_number = %s AND is_active = 1 LIMIT 1',
            [d['sectionId'], d['dayOfWeek'], d['periodNumber']],
        ):
            raise ApiError(409, 'Timetable clash: this class section already has a lecture in this period')

        if query(
            'SELECT id FROM timetable WHERE teacher_id = %s AND day_of_week = %s AND period_number = %s AND is_active = 1 LIMIT 1',
            [d['teacherId'], d['dayOfWeek'], d['periodNumber']],
        ):
            raise ApiError(409, 'Timetable clash: teacher is already assigned to another class in this period')

        tid, _ = execute(
            '''INSERT INTO timetable (class_id, section_id, subject_id, teacher_id, day_of_week, period_number, start_time, end_time, room_no, is_active)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 1)''',
            [d['classId'], d['sectionId'], d['subjectId'], d['teacherId'], d['dayOfWeek'], d['periodNumber'], d['startTime'], d['endTime'], d.get('roomNo') or None],
        )
        log_audit(request.user.id, 'TIMETABLE_SLOT_CREATED', 'timetable', tid, d, get_client_ip(request))
        return api_response('Timetable slot created', query('SELECT * FROM timetable WHERE id = %s LIMIT 1', [tid])[0], 201)


class TimetableDetailView(APIView):
    permission_classes = [require_roles('admin')]

    def delete(self, request, slot_id):
        if not query('SELECT id FROM timetable WHERE id = %s AND is_active = 1 LIMIT 1', [slot_id]):
            raise ApiError(404, 'Timetable slot not found')
        execute('DELETE FROM timetable WHERE id = %s', [slot_id])
        log_audit(request.user.id, 'TIMETABLE_SLOT_DELETED', 'timetable', slot_id, None, get_client_ip(request))
        return api_response('Timetable slot removed')


# --- Assignments ---
class AssignmentsView(APIView):
    def get(self, request):
        where, params = ['a.is_active = 1'], []
        u = request.user
        qp = request.query_params
        student_id_for_sub = None

        if u.role == 'teacher':
            t = get_teacher_by_user(u.id)
            where.append('a.teacher_id = %s')
            params.append(t['id'])
        elif u.role == 'student':
            st = get_student_by_user(u.id)
            student_id_for_sub = st['id']
            where.append('a.section_id = %s')
            params.append(st['section_id'])
        elif u.role == 'parent':
            g = get_guardian_by_user(u.id)
            if not qp.get('studentId'):
                raise ApiError(400, 'studentId is required for parent assignment view')
            assert_parent_owns_student(g['id'], int(qp['studentId']))
            st = query('SELECT id, section_id FROM students WHERE id = %s LIMIT 1', [int(qp['studentId'])])[0]
            student_id_for_sub = st['id']
            where.append('a.section_id = %s')
            params.append(st['section_id'])

        if qp.get('classId'):
            where.append('a.class_id = %s')
            params.append(int(qp['classId']))
        if qp.get('sectionId'):
            where.append('a.section_id = %s')
            params.append(int(qp['sectionId']))

        sub_select = ''
        select_params = []
        if student_id_for_sub is not None:
            sub_select = ''', (SELECT sub.submission_status FROM assignment_submissions sub WHERE sub.assignment_id = a.id AND sub.student_id = %s LIMIT 1) AS my_submission_status,
                              (SELECT sub.marks_obtained FROM assignment_submissions sub WHERE sub.assignment_id = a.id AND sub.student_id = %s LIMIT 1) AS my_marks,
                              (SELECT sub.feedback FROM assignment_submissions sub WHERE sub.assignment_id = a.id AND sub.student_id = %s LIMIT 1) AS my_feedback'''
            select_params = [student_id_for_sub, student_id_for_sub, student_id_for_sub]

        rows = query(
            f'''SELECT a.id, a.title, a.description, a.class_id, c.name AS class_name,
                       a.section_id, sec.name AS section_name, a.subject_id, subj.code AS subject_code, subj.name AS subject_name,
                       a.teacher_id, u.full_name AS teacher_name, a.due_date, a.max_marks, a.created_at,
                       (SELECT COUNT(*) FROM assignment_submissions s WHERE s.assignment_id = a.id) AS submission_count
                       {sub_select}
                FROM assignments a
                JOIN classes c ON c.id = a.class_id
                JOIN sections sec ON sec.id = a.section_id
                JOIN subjects subj ON subj.id = a.subject_id
                JOIN teachers t ON t.id = a.teacher_id
                JOIN users u ON u.id = t.user_id
                WHERE {' AND '.join(where)}
                ORDER BY a.due_date DESC''',
            [*select_params, *params],
        )
        return api_response('Assignments fetched successfully', rows)

    def post(self, request):
        if request.user.role not in ('admin', 'teacher'):
            raise ApiError(403, 'Permission denied')
        d = request.data
        if request.user.role == 'teacher':
            t = get_teacher_by_user(request.user.id)
            assert_teacher_owns_section(t['id'], int(d['sectionId']), int(d['subjectId']))
            teacher_id = t['id']
        else:
            ta = query(
                'SELECT teacher_id FROM teacher_assignments WHERE section_id = %s AND subject_id = %s AND is_active = 1 LIMIT 1',
                [d['sectionId'], d['subjectId']],
            )
            if not ta:
                raise ApiError(400, 'No teacher is assigned to this section and subject')
            teacher_id = ta[0]['teacher_id']

        due_str = str(d['dueDate']).replace('T', ' ')[:19]
        aid, _ = execute(
            '''INSERT INTO assignments (title, description, class_id, section_id, subject_id, teacher_id, due_date, max_marks, is_active)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 1)''',
            [d['title'], d['description'], d['classId'], d['sectionId'], d['subjectId'], teacher_id, due_str, d.get('maxMarks', 20)],
        )
        log_audit(request.user.id, 'ASSIGNMENT_CREATED', 'assignments', aid, {'title': d['title']}, get_client_ip(request))
        return api_response('Assignment created successfully', query('SELECT * FROM assignments WHERE id = %s LIMIT 1', [aid])[0], 201)


class AssignmentDetailView(APIView):
    permission_classes = [require_roles('admin', 'teacher')]

    def delete(self, request, assignment_id):
        rows = query('SELECT * FROM assignments WHERE id = %s AND is_active = 1 LIMIT 1', [assignment_id])
        if not rows:
            raise ApiError(404, 'Assignment not found')
        if request.user.role == 'teacher':
            t = get_teacher_by_user(request.user.id)
            if int(rows[0]['teacher_id']) != int(t['id']):
                raise ApiError(403, 'You can only delete your own assignments')
        execute('UPDATE assignments SET is_active = 0 WHERE id = %s', [assignment_id])
        log_audit(request.user.id, 'ASSIGNMENT_DELETED', 'assignments', assignment_id, None, get_client_ip(request))
        return api_response('Assignment deleted')


class AssignmentSubmitView(APIView):
    permission_classes = [require_roles('student')]

    def post(self, request, assignment_id):
        st = get_student_by_user(request.user.id)
        rows = query('SELECT * FROM assignments WHERE id = %s AND is_active = 1 LIMIT 1', [assignment_id])
        if not rows:
            raise ApiError(404, 'Assignment not found')
        asg = rows[0]
        if int(asg['section_id']) != int(st['section_id']):
            raise ApiError(403, 'This assignment is not for your class section')

        due = asg['due_date']
        if isinstance(due, str):
            due = datetime.datetime.fromisoformat(due.replace(' ', 'T'))
        now = datetime.datetime.now()
        status = 'late' if now > due else 'on_time'

        d = request.data
        execute(
            '''INSERT INTO assignment_submissions (assignment_id, student_id, submission_text, submission_link, submitted_at, submission_status)
               VALUES (%s, %s, %s, %s, CURRENT_TIMESTAMP, %s)
               ON CONFLICT(assignment_id, student_id) DO UPDATE SET
                 submission_text = excluded.submission_text,
                 submission_link = excluded.submission_link,
                 submitted_at = CURRENT_TIMESTAMP,
                 submission_status = excluded.submission_status''',
            [assignment_id, st['id'], d.get('submissionText') or None, d.get('submissionLink') or None, status],
        )
        log_audit(request.user.id, 'ASSIGNMENT_SUBMITTED', 'assignment_submissions', f"{assignment_id}:{st['id']}", {'status': status}, get_client_ip(request))
        return api_response('Assignment submitted successfully', {'assignmentId': assignment_id, 'studentId': st['id'], 'submissionStatus': status})


class AssignmentSubmissionsView(APIView):
    permission_classes = [require_roles('admin', 'teacher')]

    def get(self, request, assignment_id):
        rows = query('SELECT * FROM assignments WHERE id = %s AND is_active = 1 LIMIT 1', [assignment_id])
        if not rows:
            raise ApiError(404, 'Assignment not found')
        if request.user.role == 'teacher':
            t = get_teacher_by_user(request.user.id)
            if int(rows[0]['teacher_id']) != int(t['id']):
                raise ApiError(403, 'You can only view submissions for your own assignments')
        subs = query(
            '''SELECT sub.*, u.full_name AS student_name, st.admission_no, st.roll_no
               FROM assignment_submissions sub
               JOIN students st ON st.id = sub.student_id
               JOIN users u ON u.id = st.user_id
               WHERE sub.assignment_id = %s ORDER BY sub.submitted_at DESC''',
            [assignment_id],
        )
        return api_response('Submissions fetched', subs)


class GradeSubmissionView(APIView):
    permission_classes = [require_roles('admin', 'teacher')]

    def patch(self, request, submission_id):
        subs = query(
            '''SELECT sub.*, a.teacher_id, a.max_marks
               FROM assignment_submissions sub
               JOIN assignments a ON a.id = sub.assignment_id
               WHERE sub.id = %s LIMIT 1''',
            [submission_id],
        )
        if not subs:
            raise ApiError(404, 'Submission not found')
        sub = subs[0]
        if request.user.role == 'teacher':
            t = get_teacher_by_user(request.user.id)
            if int(sub['teacher_id']) != int(t['id']):
                raise ApiError(403, 'You can only grade submissions for your own assignments')

        marks_val = float(request.data.get('marksObtained', -1))
        if marks_val < 0 or marks_val > float(sub['max_marks']):
            raise ApiError(400, f"Marks cannot exceed maximum marks ({sub['max_marks']})")

        execute(
            'UPDATE assignment_submissions SET marks_obtained = %s, feedback = %s, graded_by = %s, graded_at = CURRENT_TIMESTAMP WHERE id = %s',
            [marks_val, request.data.get('feedback') or None, request.user.id, submission_id],
        )
        log_audit(request.user.id, 'ASSIGNMENT_GRADED', 'assignment_submissions', submission_id, {'marksObtained': marks_val}, get_client_ip(request))
        return api_response('Submission graded successfully', {'id': submission_id, 'marks_obtained': marks_val, 'feedback': request.data.get('feedback')})
