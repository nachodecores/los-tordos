export function listingParams(params,pageSize=25) {
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const rawPage = typeof params.page === "string" ? Number(params.page) : 1;
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 && rawPage <= 100000 ? rawPage : 1;
  return { q, page, from: (page - 1) * pageSize, to: page * pageSize - 1 };
}
