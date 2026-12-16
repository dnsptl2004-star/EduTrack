import json
from core.db import execute, query
from core.pagination import build_pagination_meta, parse_pagination


def get_client_ip(request):
    xff = request.META.get('HTTP_X_FORWARDED_FOR')
    if xff:
        return xff.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR')


def log_audit(user_id=None, action='', entity_type='', entity_id=None, details=None, ip_address=None):
    try:
        serialized = json.dumps(details) if details is not None else None
        execute(
            'INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address) VALUES (%s, %s, %s, %s, %s, %s)',
            [user_id, action, entity_type, str(entity_id) if entity_id is not None else None, serialized, ip_address],
        )
    except Exception:
        pass


ALLOWED_AUDIT_SORT = {
    'id': 'al.id',
    'created_at': 'al.created_at',
    'action': 'al.action',
    'entity_type': 'al.entity_type',
}


def list_audit_logs(params):
    page, limit, offset, search, sort_col, sort_order = parse_pagination(params, ALLOWED_AUDIT_SORT, 'created_at')
    where = []
    sql_params = []

    if search:
        where.append('(al.action LIKE %s OR al.entity_type LIKE %s OR u.email LIKE %s OR u.full_name LIKE %s)')
        like = f'%{search}%'
        sql_params.extend([like, like, like, like])
    if params.get('action'):
        where.append('al.action = %s')
        sql_params.append(params['action'])
    if params.get('entityType'):
        where.append('al.entity_type = %s')
        sql_params.append(params['entityType'])

    where_clause = f"WHERE {' AND '.join(where)}" if where else ''
    count_rows = query(
        f'SELECT COUNT(*) AS total FROM audit_logs al LEFT JOIN users u ON u.id = al.user_id {where_clause}',
        sql_params,
    )
    total = count_rows[0]['total'] if count_rows else 0

    rows = query(
        f'''SELECT al.id, al.user_id, u.full_name AS user_name, u.email AS user_email, u.role AS user_role,
                   al.action, al.entity_type, al.entity_id, al.details, al.ip_address, al.created_at
            FROM audit_logs al
            LEFT JOIN users u ON u.id = al.user_id
            {where_clause}
            ORDER BY {sort_col} {sort_order}
            LIMIT {limit} OFFSET {offset}''',
        sql_params,
    )

    return {'items': rows, 'pagination': build_pagination_meta(total, page, limit)}
