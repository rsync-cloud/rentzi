import type { BookingPdfData, BookingPdfDocType } from "./booking-document";

function escapePdfText(input: string): string {
  // Normalize non-ASCII punctuation to WinAnsi-safe equivalents and escape PDF literal parens/backslashes
  const normalized = input
    .replace(/[\u2018\u2019]/g, "'")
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

function formatPaymentLabel(paidAmount: number, totalAmount: number, rawStatus: string): string {
  if (totalAmount > 0 && paidAmount >= totalAmount) return "Paid Full";
  if (paidAmount > 0 && paidAmount < totalAmount) {
    return Math.abs(paidAmount * 2 - totalAmount) <= 1 ? "Paid Half" : "Partially Paid";
  }
  if (paidAmount <= 0 && rawStatus === "unpaid") return "Unpaid";
  return rawStatus.replace(/_/g, " ");
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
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

export function renderBookingPdfBuffer(data: BookingPdfData): Buffer {
  const isReservedHold = data.status === "Reserved";
  const docType: BookingPdfDocType = data.docType ?? "confirmation";

  const titles: Record<BookingPdfDocType, string> = {
    confirmation: isReservedHold
      ? "RESERVATION HOLD SUMMARY"
      : "BOOKING CONFIRMATION & RECEIPT",
    invoice: "TAX INVOICE",
    receipt: "OFFICIAL PAYMENT RECEIPT",
    agreement: "VEHICLE RENTAL AGREEMENT",
    bond: "SECURITY BOND & EXCESS NOTICE",
  };

  const cmds: string[] = [];
  // A4 dimensions in PDF points: 595 x 842
  const left = 44;
  const right = 551;
  const mid = 304;
  let y = 795;

  const text = (
    x: number,
    yPos: number,
    str: string,
    font: "F1" | "F2" | "F3" | "F4" = "F1",
    size = 9.5,
    rgb: [number, number, number] = [0.12, 0.14, 0.15],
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
    rgb: [number, number, number] = [0.12, 0.14, 0.15],
  ) => {
    // Approximate width for right alignment in Helvetica/Courier
    const charWidth = font === "F3" || font === "F4" ? size * 0.6 : size * 0.5;
    const estWidth = str.length * charWidth;
    text(Math.max(left, xRight - estWidth), yPos, str, font, size, rgb);
  };

  const rule = (yPos: number, rgb: [number, number, number] = [0.84, 0.86, 0.85], width = 0.75) => {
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

  // Header band
  fillBox(left, y - 42, right - left, 54, [0.1, 0.25, 0.2]);
  text(left + 12, y - 8, data.business.name || "Rentzi Limited NZ", "F2", 14, [1, 1, 1]);
  const contactLine = [
    data.business.gstNumber ? `GST: ${data.business.gstNumber}` : null,
    data.business.email,
    data.business.phone,
  ]
    .filter(Boolean)
    .join("  |  ");
  text(left + 12, y - 24, contactLine, "F1", 8, [0.85, 0.91, 0.88]);
  rightText(right - 12, y - 8, `REF: ${data.reference}`, "F4", 11, [1, 1, 1]);
  rightText(right - 12, y - 24, `Issued: ${data.issuedAtLabel}`, "F1", 8, [0.85, 0.91, 0.88]);
  y -= 58;

  // Document badge title + status
  fillBox(left, y - 16, right - left, 22, [0.94, 0.96, 0.95]);
  text(left + 10, y - 9, titles[docType], "F2", 9.5, [0.1, 0.25, 0.2]);
  const statusStr =
    isReservedHold && data.paymentDueAtLabel
      ? `Hold expires: ${data.paymentDueAtLabel}`
      : `Status: ${data.status}`;
  rightText(right - 10, y - 9, statusStr, "F2", 8.5, [0.35, 0.38, 0.37]);
  y -= 34;

  // Primary Driver (& Assigned Vehicle once allocated by admin)
  text(left, y, "PRIMARY DRIVER DETAILS", "F2", 8, [0.42, 0.45, 0.44]);
  if (data.vehicle) {
    text(mid, y, "ALLOCATED VEHICLE", "F2", 8, [0.42, 0.45, 0.44]);
  }
  y -= 14;

  text(left, y, data.customer.name, "F2", 11);
  if (data.vehicle) {
    text(
      mid,
      y,
      data.vehicle.make + " " + data.vehicle.model + (data.vehicle.year ? " (" + data.vehicle.year + ")" : ""),
      "F2",
      11,
    );
  }
  y -= 13;

  text(left, y, data.customer.email ?? "", "F1", 8.5, [0.35, 0.38, 0.37]);
  if (data.vehicle) {
    text(mid, y, `Rego: ${data.vehicle.rego}`, "F2", 9, [0.1, 0.25, 0.2]);
  }
  y -= 12;

  text(left, y, data.customer.phone ? `Phone: ${data.customer.phone}` : "", "F1", 8.5, [0.35, 0.38, 0.37]);
  if (data.vehicle) {
    text(
      mid,
      y,
      `Booked Category: ${data.vehicle.categoryName} | ${data.days} rental day${data.days === 1 ? "" : "s"}`,
      "F1",
      8.5,
      [0.42, 0.45, 0.44],
    );
  }
  y -= 12;

  if (data.customer.licenceNumber) {
    const lic = `Licence: ${data.customer.licenceNumber}${
      data.customer.licenceCountry ? ` (${data.customer.licenceCountry})` : ""
    }${data.customer.licenceExpiry ? ` | Exp ${data.customer.licenceExpiry}` : ""}`;
    text(left, y, lic, "F3", 8.2);
    y -= 12;
  }

  y -= 4;
  rule(y);
  y -= 16;

  // Two-column: Pickup & Return
  text(left, y, "PICKUP DETAILS", "F2", 8, [0.42, 0.45, 0.44]);
  text(mid, y, "RETURN DETAILS", "F2", 8, [0.42, 0.45, 0.44]);
  y -= 14;

  text(left, y, `${data.pickup.dateLabel} at ${data.pickup.timeLabel}`, "F2", 9.5);
  text(mid, y, `${data.returnInfo.dateLabel} at ${data.returnInfo.timeLabel}`, "F2", 9.5);
  y -= 13;

  text(left, y, data.pickup.locationName, "F2", 9, [0.1, 0.25, 0.2]);
  text(mid, y, data.returnInfo.locationName, "F2", 9, [0.1, 0.25, 0.2]);
  y -= 12;

  if (data.pickup.address || data.returnInfo.address) {
    text(left, y, (data.pickup.address ?? "").slice(0, 44), "F1", 8, [0.35, 0.38, 0.37]);
    text(mid, y, (data.returnInfo.address ?? "").slice(0, 44), "F1", 8, [0.35, 0.38, 0.37]);
    y -= 12;
  }

  y -= 6;
  rule(y);
  y -= 18;

  // Charges table header
  fillBox(left, y - 5, right - left, 18, [0.1, 0.25, 0.2]);
  text(left + 8, y + 1, "Itemized Rental & Service Charges", "F2", 8.5, [1, 1, 1]);
  rightText(right - 8, y + 1, "Amount (NZD)", "F2", 8.5, [1, 1, 1]);
  y -= 20;

  const addChargeRow = (label: string, amountStr: string, bold = false, shade?: [number, number, number]) => {
    if (shade) {
      fillBox(left, y - 5, right - left, 17, shade);
    }
    text(left + 8, y, label, bold ? "F2" : "F1", 9);
    rightText(right - 8, y, amountStr, bold ? "F4" : "F3", 9);
    y -= 17;
  };

  addChargeRow(
    `Vehicle hire (${data.days} day${data.days === 1 ? "" : "s"})`,
    money(data.pricing.baseAmount),
  );

  if (data.pricing.discountAmount > 0 && data.pricing.discountLabel) {
    addChargeRow(data.pricing.discountLabel, `-${money(data.pricing.discountAmount)}`);
  }

  if (data.extrasItems && data.extrasItems.length > 0) {
    for (const item of data.extrasItems) {
      addChargeRow(
        `Extra: ${item.name}${item.quantity > 1 ? ` (x${item.quantity})` : ""}`,
        money(item.amount),
      );
    }
  } else if (data.pricing.extrasAmount > 0) {
    addChargeRow("Optional extras & additional driver", money(data.pricing.extrasAmount));
  }

  if (data.pricing.insuranceAmount > 0) {
    addChargeRow("Insurance & excess protection", money(data.pricing.insuranceAmount));
  }
  if (data.pricing.oneWayFee > 0) {
    addChargeRow("One-way return relocation fee", money(data.pricing.oneWayFee));
  }
  if (data.pricing.outOfHoursFee > 0) {
    addChargeRow("Out-of-hours service fee", money(data.pricing.outOfHoursFee));
  }

  const gstRate =
    data.pricing.gstAmount > 0 && data.pricing.totalAmount > data.pricing.gstAmount
      ? data.pricing.gstAmount / (data.pricing.totalAmount - data.pricing.gstAmount)
      : null;
  const gstPct = gstRate !== null ? ` (${Math.round(gstRate * 10000) / 100}%)` : "";
  addChargeRow(`GST included${gstPct}`, money(data.pricing.gstAmount), false, [0.96, 0.96, 0.96]);

  rule(y + 12);
  addChargeRow("Total Rental Amount (NZD)", money(data.pricing.totalAmount), true, [0.92, 0.95, 0.93]);
  addChargeRow(
    `Amount Paid (${formatPaymentLabel(data.pricing.paidAmount, data.pricing.totalAmount, data.pricing.paymentStatus)})`,
    money(data.pricing.paidAmount),
    true,
    [0.9, 0.96, 0.92],
  );

  const balanceDue = Math.max(0, data.pricing.totalAmount - data.pricing.paidAmount);
  if (balanceDue > 0) {
    addChargeRow(
      isReservedHold ? "Total Payable to Confirm Reservation" : "Remaining Balance Due at Pickup",
      money(balanceDue),
      true,
      [0.98, 0.92, 0.91],
    );
  }

  y -= 10;

  // Doc-type specific clauses
  if (docType === "agreement") {
    text(left, y, "HIRER ACKNOWLEDGEMENT & SIGNATURES", "F2", 8.5, [0.1, 0.25, 0.2]);
    y -= 13;
    const ackLines = wrapLines(
      data.vehicle ? `The hirer acknowledges inspecting the vehicle (${data.vehicle.make} ${data.vehicle.model}, Rego ${data.vehicle.rego}) and agrees to return it on or before ${data.returnInfo.dateLabel} at ${data.returnInfo.timeLabel} to ${data.returnInfo.locationName}.` : `The hirer acknowledges inspecting the rental vehicle and agrees to return it on or before ${data.returnInfo.dateLabel} at ${data.returnInfo.timeLabel} to ${data.returnInfo.locationName}.`,
      92,
    );
    for (const line of ackLines) {
      text(left, y, line, "F1", 8.3, [0.3, 0.33, 0.32]);
      y -= 11;
    }
    y -= 18;
    cmds.push(`0.75 w 0.45 0.48 0.47 RG ${left} ${y} m ${mid - 16} ${y} l S`);
    cmds.push(`0.75 w 0.45 0.48 0.47 RG ${mid} ${y} m ${right} ${y} l S`);
    y -= 11;
    text(left, y, `Primary Hirer Signature (${data.customer.name})`, "F1", 8, [0.4, 0.43, 0.42]);
    text(mid, y, `Authorized Representative (${data.business.name})`, "F1", 8, [0.4, 0.43, 0.42]);
    y -= 16;
  } else if (docType === "bond") {
    text(left, y, "SECURITY BOND & LIABILITY SUMMARY", "F2", 8.5, [0.1, 0.25, 0.2]);
    y -= 13;
    const bondLines = wrapLines(
      `A security bond authorisation is required in the primary driver's name at pickup and released upon on-time return in original condition. Insurance cover selected: ${
        data.pricing.insuranceAmount > 0 ? money(data.pricing.insuranceAmount) : "Standard excess terms apply"
      }.`,
      92,
    );
    for (const line of bondLines) {
      text(left, y, line, "F1", 8.3, [0.3, 0.33, 0.32]);
      y -= 11;
    }
    y -= 8;
  }

  // Pickup checklist
  if (y > 125) {
    text(left, y, "PICKUP CHECKLIST & RENTAL TERMS", "F2", 8.5, [0.1, 0.25, 0.2]);
    y -= 13;
    const notes = [
      `- Present a valid full driver licence matching the primary driver name and booking reference ${data.reference} at pickup.`,
      "- A valid payment card in the primary driver's name is required at check-in for the security bond and any remaining balance.",
      "- All amounts are stated in New Zealand Dollars (NZD) and include Goods and Services Tax (GST) where applicable.",
    ];
    for (const note of notes) {
      for (const line of wrapLines(note, 94)) {
        if (y < 65) break;
        text(left, y, line, "F1", 8, [0.35, 0.38, 0.37]);
        y -= 11;
      }
    }
  }

  // Footer
  rule(46);
  text(
    left,
    33,
    `${data.business.name} | ${data.business.email}${data.business.phone ? ` | ${data.business.phone}` : ""}`,
    "F1",
    8,
    [0.45, 0.48, 0.47],
  );
  rightText(right, 33, `Ref ${data.reference}`, "F3", 8, [0.45, 0.48, 0.47]);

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
