# Gallery screen on the real `/api/gallery`

**Labels:** feature, web · **Depends on:** backend issue "REST API: gallery and stats"

## Scope
- `lib/api.ts`: replace the localStorage mock with:
  - `GET ${SERVER_URL}/api/gallery?type=` and `/api/gallery/stats`, with `Authorization: Bearer`;
  - a 401 → log out.
  - Keep the mock only for `VITE_USE_MOCK=true`.
- Gallery screen: loading and empty states, type filter wired to `?type=`.
- Image URLs expire after 1 h: refetch the gallery when an image fails to load (once).
- Save/Share (Android share sheet, Windows Save dialog) work with the presigned URLs.
