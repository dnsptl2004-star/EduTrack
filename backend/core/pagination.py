import math


def parse_pagination(params, allowed_sort_map, default_sort='id'):
    try:
        page = max(1, int(params.get('page', 1)))
    except (TypeError, ValueError):
        page = 1
    try:
        limit = min(100, max(1, int(params.get('limit', 10))))
    except (TypeError, ValueError):
        limit = 10

    offset = (page - 1) * limit
    search = str(params.get('search', '') or '').strip()
    sort_col = allowed_sort_map.get(params.get('sortBy'), allowed_sort_map.get(default_sort, default_sort))
    sort_order = 'ASC' if str(params.get('sortOrder', '')).upper() == 'ASC' else 'DESC'
    return page, limit, offset, search, sort_col, sort_order


def build_pagination_meta(total, page, limit):
    total_num = int(total or 0)
    return {
        'total': total_num,
        'page': page,
        'limit': limit,
        'totalPages': max(1, math.ceil(total_num / limit)),
    }
