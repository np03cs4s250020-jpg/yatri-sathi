export const PAGE_SIZE = 20;

/** { page, pages, total } for a list, with the page kept inside the range that exists. */
export function pageInfo(total, requested = 1, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(1, Number(requested) || 1), pages);
  return { page, pages, total, skip: (page - 1) * size, size };
}
