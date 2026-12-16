from contextlib import contextmanager
from django.db import connection, transaction


def _rows_to_dicts(cursor):
    columns = [col[0] for col in cursor.description] if cursor.description else []
    return [dict(zip(columns, row)) for row in cursor.fetchall()]


def query(sql, params=None):
    """Executes a parameterized SELECT query and returns a list of dicts."""
    with connection.cursor() as cursor:
        cursor.execute(sql, params or [])
        return _rows_to_dicts(cursor)


def execute(sql, params=None):
    """Executes a parameterized INSERT/UPDATE/DELETE and returns (lastrowid, rowcount)."""
    with connection.cursor() as cursor:
        cursor.execute(sql, params or [])
        return cursor.lastrowid, cursor.rowcount


@contextmanager
def with_transaction():
    """Context manager for atomic database transactions."""
    with transaction.atomic():
        yield
