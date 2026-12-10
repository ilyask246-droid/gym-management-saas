// Pagination controls: page size selector 10/25/50/100 + prev/next + totals.
export default function Pagination({ meta, onPage, onLimit }) {
  if (!meta) return null;
  const { total, page, limit, totalPages } = meta;
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  return (
    <div className="pagination">
      <span>Showing {from}–{to} of {total} · Page {page} / {totalPages}</span>
      <label>Per page
        <select value={limit} onChange={e => onLimit(Number(e.target.value))}>
          {[10, 25, 50, 100].map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <button disabled={page <= 1} onClick={() => onPage(page - 1)}>← Prev</button>
      <button disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Next →</button>
    </div>
  );
}
