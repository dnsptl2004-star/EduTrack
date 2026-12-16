from core.db import query
from core.exceptions import ApiError


def get_teacher_by_user(user_id):
    rows = query('SELECT * FROM teachers WHERE user_id = %s AND is_active = 1 LIMIT 1', [user_id])
    if not rows:
        raise ApiError(403, 'Active teacher profile not found for this account')
    return rows[0]


def get_student_by_user(user_id):
    rows = query('SELECT * FROM students WHERE user_id = %s AND is_active = 1 LIMIT 1', [user_id])
    if not rows:
        raise ApiError(403, 'Active student profile not found for this account')
    return rows[0]


def get_guardian_by_user(user_id):
    rows = query('SELECT * FROM guardians WHERE user_id = %s AND is_active = 1 LIMIT 1', [user_id])
    if not rows:
        raise ApiError(403, 'Active parent/guardian profile not found for this account')
    return rows[0]


def assert_teacher_owns_section(teacher_id, section_id, subject_id=None):
    sql = 'SELECT id FROM teacher_assignments WHERE teacher_id = %s AND section_id = %s AND is_active = 1'
    params = [teacher_id, section_id]
    if subject_id is not None:
        sql += ' AND subject_id = %s'
        params.append(subject_id)
    sql += ' LIMIT 1'
    if not query(sql, params):
        raise ApiError(403, 'You are not assigned to this class/section or subject')
    return True


def assert_parent_owns_student(guardian_id, student_id):
    rows = query(
        'SELECT id FROM student_guardian WHERE guardian_id = %s AND student_id = %s LIMIT 1',
        [guardian_id, student_id],
    )
    if not rows:
        raise ApiError(403, 'You do not have access to this student record')
    return True


def assert_can_access_student(user, student_id):
    rows = query(
        'SELECT id, user_id, class_id, section_id FROM students WHERE id = %s AND is_active = 1 LIMIT 1',
        [student_id],
    )
    if not rows:
        raise ApiError(404, 'Student not found')
    student = rows[0]

    if user.role == 'admin':
        return student
    if user.role == 'student':
        if int(student['user_id']) != int(user.id):
            raise ApiError(403, 'Students can only access their own records')
        return student
    if user.role == 'parent':
        guardian = get_guardian_by_user(user.id)
        assert_parent_owns_student(guardian['id'], student['id'])
        return student
    if user.role == 'teacher':
        teacher = get_teacher_by_user(user.id)
        assert_teacher_owns_section(teacher['id'], student['section_id'])
        return student

    raise ApiError(403, 'Access denied')
