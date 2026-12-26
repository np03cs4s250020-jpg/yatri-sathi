import Button from './Button.jsx';

/** "Showing 1–20 of 57" with Previous and Next. Hidden when everything fits on one page. */
export default function Pager({ page, pages, total, shown, size = 20, onPage }) {
  if (pages <= 1) return null;
  const first = (page - 1) * size + 1;
  return (
    <nav
      aria-label="Pages"
      className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3 text-sm"
    >
      <span className="text-slate">
        Showing {first}–{first + shown - 1} of {total}
      </span>
      <span className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          Next
        </Button>
      </span>
    </nav>
  );
}
