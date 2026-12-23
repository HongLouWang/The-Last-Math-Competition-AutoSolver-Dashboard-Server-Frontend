interface PagerProps {
  offset: number;
  limit: number;
  total: number;
  onChange: (nextOffset: number) => void;
}

export function Pager({ offset, limit, total, onChange }: PagerProps) {
  const page = Math.floor(offset / limit) + 1;
  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="pager">
      <button type="button" disabled={offset <= 0} onClick={() => onChange(Math.max(0, offset - limit))}>
        Prev
      </button>
      <span className="muted">
        Page {page} / {pages} ({total} total)
      </span>
      <button type="button" disabled={offset + limit >= total} onClick={() => onChange(offset + limit)}>
        Next
      </button>
    </div>
  );
}
