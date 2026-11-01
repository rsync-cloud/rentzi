/**
 * Renders a JSON-LD script tag inline.
 * Google reads these anywhere in the HTML - head, body, anywhere.
 * Safe for server components (no client JS needed).
 */
export function JsonLd({
  data,
}: {
  data: Record<string, unknown> | Record<string, unknown>[];
}) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
