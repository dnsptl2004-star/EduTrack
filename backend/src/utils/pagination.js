/**
 * Parses pagination, search, and safe whitelisted sort options from query params.
 */
function parsePagination(queryParams = {}, allowedSortMap = {}, defaultSort = 'id') {
  const page = Math.max(1, parseInt(queryParams.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(queryParams.limit, 10) || 10));
  const offset = (page - 1) * limit;
  const search = typeof queryParams.search === 'string' ? queryParams.search.trim() : '';

  const requestedSort = queryParams.sortBy;
  const sortColumn = allowedSortMap[requestedSort] || allowedSortMap[defaultSort] || defaultSort;
  const sortOrder = String(queryParams.sortOrder || '').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  return { page, limit, offset, search, sortColumn, sortOrder };
}

function buildPaginationMeta(total, page, limit) {
  return {
    total: Number(total) || 0,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil((Number(total) || 0) / limit)),
  };
}

module.exports = { parsePagination, buildPaginationMeta };
