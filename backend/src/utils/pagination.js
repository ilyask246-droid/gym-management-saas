// Server-side pagination: default 10/page, user may pick 10/25/50/100.
// Limit is hard-clamped to 1..100 to bound query cost / API latency.
function parsePagination(req) {
  let page = parseInt(req.query.page, 10);
  let limit = parseInt(req.query.limit, 10);
  if (!Number.isFinite(page) || page < 1) page = 1;
  if (!Number.isFinite(limit) || limit < 1) limit = 10;
  if (limit > 100) limit = 100;
  return { page, limit, offset: (page - 1) * limit };
}
function pageMeta(total, page, limit) {
  return { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}
module.exports = { parsePagination, pageMeta };
