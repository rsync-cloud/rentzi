import type { QuoteData } from "./quote-document";

function escapePdfText(input: string): string {
  const normalized = input
    .replace(/[\u2018\u2019]/g, "\x27")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u00B7/g, "|")
    .replace(/[^\x20-\x7E]/g, " ");
  return normalized.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function money(cents: number): string {
  return (
    new Intl.NumberFormat("en-NZ", {
      style: "currency",
      currency: "NZD",
      minimumFractionDigits: 2,
    }).format(cents / 100) + " NZD"
  );
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += " " + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function generateQuotePdf(data: QuoteData): Promise<Buffer> {
  const C_BUSH: [number, number, number] = [0.165, 0.302, 0.227];
  const C_RUST: [number, number, number] = [0.722, 0.329, 0.165];
  const C_INK: [number, number, number] = [0.110, 0.106, 0.094];
  const C_STONE: [number, number, number] = [0.431, 0.412, 0.373];
  const C_FOG: [number, number, number] = [0.839, 0.824, 0.780];
  const C_PAPER: [number, number, number] = [0.988, 0.984, 0.973];
  const C_BONE: [number, number, number] = [0.969, 0.957, 0.933];
  const C_BUSH_LT: [number, number, number] = [0.922, 0.945, 0.929];
  const C_WHITE: [number, number, number] = [1, 1, 1];

  const cmds: string[] = [];
  const left = 42;
  const right = 553;
  const mid = 304;
  let y = 796;

  const text = (
    x: number,
    yPos: number,
    str: string,
    font: "F1" | "F2" | "F3" | "F4" = "F1",
    size = 9.5,
    rgb: [number, number, number] = C_INK,
  ) => {
    cmds.push(
      `BT /${font} ${size} Tf ${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${x.toFixed(1)} ${yPos.toFixed(1)} Td (${escapePdfText(str)}) Tj ET`,
    );
  };

  const rightText = (
    xRight: number,
    yPos: number,
    str: string,
    font: "F1" | "F2" | "F3" | "F4" = "F3",
    size = 9.5,
    rgb: [number, number, number] = C_INK,
  ) => {
    const charWidth = font === "F3" || font === "F4" ? size * 0.6 : size * 0.49;
    const estWidth = str.length * charWidth;
    text(Math.max(left, xRight - estWidth), yPos, str, font, size, rgb);
  };

  const rule = (yPos: number, rgb: [number, number, number] = C_FOG, width = 0.8) => {
    cmds.push(`${width} w ${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${left} ${yPos.toFixed(1)} m ${right} ${yPos.toFixed(1)} l S`);
  };

  const fillBox = (
    x: number,
    yBottom: number,
    w: number,
    h: number,
    rgb: [number, number, number],
  ) => {
    cmds.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${x.toFixed(1)} ${yBottom.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`);
  };

  const strokeBox = (
    x: number,
    yBottom: number,
    w: number,
    h: number,
    rgb: [number, number, number] = C_FOG,
    width = 0.75,
  ) => {
    cmds.push(`${width} w ${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${x.toFixed(1)} ${yBottom.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re S`);
  };

  fillBox(left, y + 6, right - left, 4, C_RUST);
  fillBox(left, y - 56, right - left, 62, C_PAPER);
  strokeBox(left, y - 56, right - left, 62, C_FOG, 0.75);

  fillBox(left + 12, y - 45, 38, 38, C_BUSH);
  cmds.push(`1.4 w 0.969 0.957 0.933 RG ${(left + 18).toFixed(1)} ${(y - 39).toFixed(1)} m ${(left + 31).toFixed(1)} ${(y - 13).toFixed(1)} l ${(left + 44).toFixed(1)} ${(y - 39).toFixed(1)} l h S`);
  cmds.push(`1.4 w 0.722 0.329 0.165 RG ${(left + 31).toFixed(1)} ${(y - 15).toFixed(1)} m ${(left + 31).toFixed(1)} ${(y - 39).toFixed(1)} l S`);

  text(left + 58, y - 16, data.business.name || "Rentzi Limited NZ", "F2", 14.5, C_INK);
  text(left + 58, y - 28, "AOTEAROA NEW ZEALAND VEHICLE HIRE", "F2", 7.2, C_RUST);
  const contactLine = [
    data.business.gstNumber ? `GST No. ${data.business.gstNumber}` : null,
    data.business.phone || null,
    data.business.email || null,
  ]
    .filter(Boolean)
    .join("  |  ");
  text(left + 58, y - 41, contactLine, "F1", 7.8, C_STONE);

  rightText(right - 12, y - 15, `QUOTE: ${data.reference}`, "F4", 10.5, C_BUSH);
  rightText(right - 12, y - 28, `Issued: ${data.issuedAtLabel}`, "F1", 8, C_STONE);
  rightText(right - 12, y - 41, `Valid until: ${data.expiresAtLabel}`, "F2", 7.8, C_RUST);
  y -= 68;

  fillBox(left, y - 18, right - left, 24, C_BONE);
  strokeBox(left, y - 18, right - left, 24, C_FOG, 0.6);
  text(left + 12, y - 9, "RENTAL ESTIMATE & QUOTE", "F2", 9.5, C_BUSH);
  rightText(right - 12, y - 9, "Subject to availability at booking", "F2", 8.2, C_STONE);
  y -= 34;

  const boxH = 62;
  fillBox(left, y - boxH, (right - left) / 2 - 5, boxH, C_PAPER);
  strokeBox(left, y - boxH, (right - left) / 2 - 5, boxH, C_FOG, 0.7);
  fillBox(mid + 5, y - boxH, right - (mid + 5), boxH, C_PAPER);
  strokeBox(mid + 5, y - boxH, right - (mid + 5), boxH, C_FOG, 0.7);

  text(left + 10, y - 13, "PREPARED FOR", "F2", 7.5, C_RUST);
  text(mid + 15, y - 13, "VEHICLE CATEGORY & TERM", "F2", 7.5, C_RUST);
  text(left + 10, y - 27, data.fullName, "F2", 10.5, C_INK);
  text(mid + 15, y - 27, data.categoryName, "F2", 10.5, C_INK);
  text(left + 10, y - 40, data.email, "F1", 8.5, C_STONE);
  text(mid + 15, y - 40, `Duration: ${data.days} day${data.days === 1 ? "" : "s"}`, "F2", 8.8, C_BUSH);
  if (data.phone) {
    text(left + 10, y - 52, `Phone: ${data.phone}`, "F1", 8.2, C_STONE);
  }
  text(mid + 15, y - 52, `Expires: ${data.expiresAtLabel}`, "F1", 8.2, C_RUST);
  y -= boxH + 12;

  const schedH = 50;
  fillBox(left, y - schedH, (right - left) / 2 - 5, schedH, C_PAPER);
  strokeBox(left, y - schedH, (right - left) / 2 - 5, schedH, C_FOG, 0.7);
  fillBox(mid + 5, y - schedH, right - (mid + 5), schedH, C_PAPER);
  strokeBox(mid + 5, y - schedH, right - (mid + 5), schedH, C_FOG, 0.7);

  text(left + 10, y - 13, "PICKUP SCHEDULE & BRANCH", "F2", 7.5, C_RUST);
  text(mid + 15, y - 13, "RETURN SCHEDULE & BRANCH", "F2", 7.5, C_RUST);
  text(left + 10, y - 27, `${data.pickupDateLabel} at ${data.pickupTimeLabel}`, "F2", 9.5, C_INK);
  text(mid + 15, y - 27, `${data.returnDateLabel} at ${data.returnTimeLabel}`, "F2", 9.5, C_INK);
  text(left + 10, y - 40, data.pickupLocationName, "F2", 8.8, C_BUSH);
  text(mid + 15, y - 40, data.returnLocationName, "F2", 8.8, C_BUSH);
  y -= schedH + 16;

  fillBox(left, y - 5, right - left, 20, C_BUSH);
  text(left + 10, y + 1, "Estimated Pricing Breakdown", "F2", 8.5, C_WHITE);
  rightText(right - 10, y + 1, "Amount (NZD)", "F2", 8.5, C_WHITE);
  y -= 21;

  const addRow = (
    label: string,
    amountStr: string,
    bold = false,
    shade?: [number, number, number],
    amountColor: [number, number, number] = C_INK,
  ) => {
    if (shade) {
      fillBox(left, y - 5, right - left, 17.5, shade);
    }
    text(left + 10, y, label, bold ? "F2" : "F1", 9, C_INK);
    rightText(right - 10, y, amountStr, bold ? "F4" : "F3", 9, amountColor);
    y -= 17.5;
  };

  addRow(
    `Estimated hire (${data.categoryName}, ${data.days} day${data.days === 1 ? "" : "s"})`,
    money(data.baseAmount),
  );

  if (data.discountAmount > 0) {
    addRow(
      data.discountLabel ? `Discount (${data.discountLabel})` : "Discount applied",
      `-${money(data.discountAmount)}`,
      false,
      undefined,
      C_BUSH,
    );
  }

  const oohFee = Math.max(0, data.totalAmount - data.baseAmount + data.discountAmount);
  if (oohFee > 0) {
    addRow("Additional / service fees", money(oohFee));
  }

  const gstRate =
    data.gstAmount > 0 && data.totalAmount > data.gstAmount
      ? data.gstAmount / (data.totalAmount - data.gstAmount)
      : null;
  const gstPct = gstRate !== null ? ` (${Math.round(gstRate * 10000) / 100}%)` : "";
  addRow(`GST included${gstPct}`, money(data.gstAmount), false, C_PAPER, C_STONE);

  rule(y + 12, C_FOG, 0.9);
  addRow("Estimated Total (NZD)", money(data.totalAmount), true, C_BUSH_LT, C_INK);

  y -= 14;
  if (y > 105) {
    text(left, y, "QUOTE TERMS & NOTES", "F2", 8.2, C_BUSH);
    y -= 13;
    const notes = [
      `- This quote is valid until ${data.expiresAtLabel}. Vehicle availability and rates are confirmed upon booking completion.`,
      "- Optional insurance/cover tiers, extras, bonds, tolls, and one-way or after-hours fees (if applicable) are shown prior to payment.",
      "- All amounts are in New Zealand Dollars (NZD) and include GST where applicable.",
    ];
    for (const note of notes) {
      for (const line of wrapLines(note, 96)) {
        if (y < 62) break;
        text(left, y, line, "F1", 7.9, C_STONE);
        y -= 11;
      }
    }
  }

  rule(46, C_FOG, 0.8);
  text(
    left,
    33,
    `${data.business.name || "Rentzi Limited NZ"}${data.business.gstNumber ? `  |  GST ${data.business.gstNumber}` : ""}${data.business.email ? `  |  ${data.business.email}` : ""}`,
    "F1",
    7.8,
    C_STONE,
  );
  rightText(right, 33, `Quote ${data.reference}`, "F3", 7.8, C_STONE);

  const contentStream = cmds.join("\n");
  const contentLen = Buffer.byteLength(contentStream, "latin1");

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R /F4 7 0 R >> >> /Contents 8 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n",
    "6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>\nendobj\n",
    "7 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>\nendobj\n",
    `8 0 obj\n<< /Length ${contentLen} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "latin1");
}
