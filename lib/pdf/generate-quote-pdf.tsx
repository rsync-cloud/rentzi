import { renderToBuffer } from "@react-pdf/renderer";
import { QuoteDocument, type QuoteData } from "./quote-document";

export async function generateQuotePdf(data: QuoteData): Promise<Buffer> {
  return renderToBuffer(<QuoteDocument data={data} />);
}
