/**
 * Joins the path segments of an image proxy request into a backend path, or
 * returns null if any segment isn't a plain name or ID.
 *
 * Next.js decodes each segment, so an encoded slash can hide `../` inside one
 * and reach backend routes outside /api/image. Allowing only the characters
 * that image routes use rules that out.
 */
export function buildImagePath(segments: string[]): string | null {
  const isSafe = segments.every((segment) => /^[A-Za-z0-9_-]+$/.test(segment));
  return isSafe && segments.length > 0 ? segments.join("/") : null;
}
