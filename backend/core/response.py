from rest_framework.response import Response


def api_response(message, data=None, status_code=200, errors=None):
    """Standard API response envelope: { success, message, data, errors }."""
    return Response(
        {
            'success': 200 <= status_code < 300,
            'message': message,
            'data': data,
            'errors': errors,
        },
        status=status_code,
    )
