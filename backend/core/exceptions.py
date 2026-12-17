from django.db import IntegrityError
from rest_framework.exceptions import AuthenticationFailed, NotAuthenticated, PermissionDenied
from rest_framework.response import Response
from rest_framework.views import exception_handler


class ApiError(Exception):
    def __init__(self, status_code, message, errors=None):
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.errors = errors


def custom_exception_handler(exc, context):
    if isinstance(exc, ApiError):
        return Response(
            {
                'success': False,
                'message': exc.message,
                'data': None,
                'errors': exc.errors,
            },
            status=exc.status_code,
        )

    if isinstance(exc, (NotAuthenticated, AuthenticationFailed)):
        return Response(
            {
                'success': False,
                'message': str(exc.detail) if hasattr(exc, 'detail') else 'Authentication required',
                'data': None,
                'errors': None,
            },
            status=401,
        )

    if isinstance(exc, PermissionDenied):
        return Response(
            {
                'success': False,
                'message': str(exc.detail) if hasattr(exc, 'detail') else 'Permission denied',
                'data': None,
                'errors': None,
            },
            status=403,
        )

    if isinstance(exc, IntegrityError):
        msg = str(exc)
        if 'uq_users_email' in msg or 'users.email' in msg:
            friendly = 'Email address is already registered'
        elif 'uq_students_admission_no' in msg or 'students.admission_no' in msg:
            friendly = 'Admission number already exists'
        elif 'uq_students_section_roll' in msg or ('students.section_id' in msg and 'students.roll_no' in msg):
            friendly = 'Roll number is already assigned in this section'
        elif 'uq_teachers_emp_code' in msg or 'teachers.employee_code' in msg:
            friendly = 'Employee code already exists'
        elif 'Duplicate' in msg or '1062' in msg or 'UNIQUE constraint failed' in msg:
            friendly = 'Duplicate record already exists'
        else:
            friendly = 'Database constraint check failed'
        return Response(
            {'success': False, 'message': friendly, 'data': None, 'errors': None},
            status=409 if ('Duplicate' in msg or '1062' in msg or 'UNIQUE constraint failed' in msg) else 400,
        )

    response = exception_handler(exc, context)
    if response is not None:
        return Response(
            {
                'success': False,
                'message': str(response.data.get('detail', 'Request failed')) if isinstance(response.data, dict) else 'Request failed',
                'data': None,
                'errors': None,
            },
            status=response.status_code,
        )

    return Response(
        {'success': False, 'message': str(exc) or 'Internal server error', 'data': None, 'errors': None},
        status=500,
    )
