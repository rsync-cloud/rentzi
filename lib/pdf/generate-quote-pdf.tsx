import type { QuoteData } from "./quote-document";

export async function generateQuotePdf(data: QuoteData): Promise<Buffer> {
  const [{ renderToBuffer }, { QuoteDocument }] = await Promise.all([
    import("@react-pdf/renderer"),
    import("./quote-document"),
  ]);
  return renderToBuffer(<QuoteDocument data={data} />);
}
