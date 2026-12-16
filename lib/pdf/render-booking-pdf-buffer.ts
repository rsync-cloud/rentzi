import type { BookingPdfData, BookingPdfDocType } from "./booking-document";

function escapePdfText(input: string): string {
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
  if (totalAmount > 0 && paidAmount >= totalAmount) return "Paid in Full";
  if (paidAmount > 0 && paidAmount < totalAmount) {
    return Math.abs(paidAmount * 2 - totalAmount) <= 1 ? "Deposit Paid (50%)" : "Partially Paid";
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

  // Rentzi palette in 0..1 RGB
  const C_BUSH: [number, number, number] = [0.165, 0.302, 0.227];     // #2A4D3A
  const C_RUST: [number, number, number] = [0.722, 0.329, 0.165];     // #B8542A
  const C_INK: [number, number, number] = [0.110, 0.106, 0.094];      // #1C1B18
  const C_STONE: [number, number, number] = [0.431, 0.412, 0.373];    // #6E695F
  const C_FOG: [number, number, number] = [0.839, 0.824, 0.780];      // #D6D2C7
  const C_PAPER: [number, number, number] = [0.988, 0.984, 0.973];    // #FCFBF8
  const C_BONE: [number, number, number] = [0.969, 0.957, 0.933];     // #F7F4EE
  const C_BUSH_LT: [number, number, number] = [0.922, 0.945, 0.929];  // #EBF1ED
  const C_RUST_LT: [number, number, number] = [0.976, 0.929, 0.906];  // #F9EDE7
  const C_WHITE: [number, number, number] = [1, 1, 1];

  const cmds: string[] = [];
  // A4 dimensions in PDF points: 595 x 842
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

  // Top accent bar + Letterhead card
  fillBox(left, y + 6, right - left, 4, C_RUST);
  fillBox(left, y - 54, right - left, 60, C_PAPER);
  strokeBox(left, y - 54, right - left, 60, C_FOG, 0.75);

  // Geometric Rentzi emblem box on left
  fillBox(left + 12, y - 44, 38, 38, C_BUSH);
  cmds.push(`1.4 w 0.969 0.957 0.933 RG ${(left + 18).toFixed(1)} ${(y - 38).toFixed(1)} m ${(left + 31).toFixed(1)} ${(y - 12).toFixed(1)} l ${(left + 44).toFixed(1)} ${(y - 38).toFixed(1)} l h S`);
  cmds.push(`1.4 w 0.722 0.329 0.165 RG ${(left + 31).toFixed(1)} ${(y - 14).toFixed(1)} m ${(left + 31).toFixed(1)} ${(y - 38).toFixed(1)} l S`);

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

  // Right reference & issue date
  rightText(right - 12, y - 15, `REF: ${data.reference}`, "F4", 11, C_BUSH);
  rightText(right - 12, y - 28, `Issued: ${data.issuedAtLabel}`, "F1", 8, C_STONE);
  if (data.paymentDueAtLabel && isReservedHold) {
    rightText(right - 12, y - 40, `Hold until: ${data.paymentDueAtLabel}`, "F2", 7.8, C_RUST);
  }
  y -= 66;

  // Document type banner + status pill
  fillBox(left, y - 18, right - left, 24, C_BONE);
  strokeBox(left, y - 18, right - left, 24, C_FOG, 0.6);
  text(left + 12, y - 9, titles[docType], "F2", 9.5, C_BUSH);
  const statusStr = `Status: ${data.status}`;
  rightText(right - 12, y - 9, statusStr, "F2", 8.5, C_INK);
  y -= 34;

  // Driver & Vehicle / Category card
  const boxTopY = y;
  const driverBoxH = data.customer.licenceNumber ? 76 : 64;
  fillBox(left, boxTopY - driverBoxH, (right - left) / 2 - 5, driverBoxH, C_PAPER);
  strokeBox(left, boxTopY - driverBoxH, (right - left) / 2 - 5, driverBoxH, C_FOG, 0.7);
  fillBox(mid + 5, boxTopY - driverBoxH, right - (mid + 5), driverBoxH, C_PAPER);
  strokeBox(mid + 5, boxTopY - driverBoxH, right - (mid + 5), driverBoxH, C_FOG, 0.7);

  let dy = boxTopY - 13;
  text(left + 10, dy, "PRIMARY DRIVER", "F2", 7.5, C_RUST);
  text(mid + 15, dy, data.vehicle ? "ALLOCATED VEHICLE" : "SELECTED VEHICLE CATEGORY", "F2", 7.5, C_RUST);
  dy -= 14;

  text(left + 10, dy, data.customer.name, "F2", 10.5, C_INK);
  if (data.vehicle) {
    text(
      mid + 15,
      dy,
      `${data.vehicle.make} ${data.vehicle.model}${data.vehicle.year ? ` (${data.vehicle.year})` : ""}`,
      "F2",
      10.5,
      C_INK,
    );
  } else {
    text(mid + 15, dy, `Category booking (${data.days} day${data.days === 1 ? "" : "s"})`, "F2", 10, C_INK);
  }
  dy -= 13;

  if (data.customer.email) {
    text(left + 10, dy, data.customer.email, "F1", 8.5, C_STONE);
  }
  if (data.vehicle) {
    text(mid + 15, dy, `Rego: ${data.vehicle.rego}`, "F2", 8.8, C_BUSH);
  } else {
    text(mid + 15, dy, "Vehicle assigned prior to pickup", "F1", 8.5, C_STONE);
  }
  dy -= 12;

  if (data.customer.phone) {
    text(left + 10, dy, `Phone: ${data.customer.phone}`, "F1", 8.3, C_STONE);
  }
  if (data.vehicle) {
    text(
      mid + 15,
      dy,
      `${data.vehicle.categoryName}  |  ${data.days} rental day${data.days === 1 ? "" : "s"}`,
      "F1",
      8.2,
      C_STONE,
    );
  }
  dy -= 13;

  if (data.customer.licenceNumber) {
    const lic = `Licence: ${data.customer.licenceNumber}${
      data.customer.licenceCountry ? ` (${data.customer.licenceCountry})` : ""
    }${data.customer.licenceExpiry ? ` | Exp ${data.customer.licenceExpiry}` : ""}`;
    text(left + 10, dy, lic, "F3", 8.2, C_INK);
  }

  y = boxTopY - driverBoxH - 12;

  // Two-column: Pickup & Return schedule
  const schedTopY = y;
  const schedH = data.pickup.address || data.returnInfo.address ? 56 : 44;
  fillBox(left, schedTopY - schedH, (right - left) / 2 - 5, schedH, C_PAPER);
  strokeBox(left, schedTopY - schedH, (right - left) / 2 - 5, schedH, C_FOG, 0.7);
  fillBox(mid + 5, schedTopY - schedH, right - (mid + 5), schedH, C_PAPER);
  strokeBox(mid + 5, schedTopY - schedH, right - (mid + 5), schedH, C_FOG, 0.7);

  let sy = schedTopY - 13;
  text(left + 10, sy, "PICKUP SCHEDULE & BRANCH", "F2", 7.5, C_RUST);
  text(mid + 15, sy, "RETURN SCHEDULE & BRANCH", "F2", 7.5, C_RUST);
  sy -= 14;

  text(left + 10, sy, `${data.pickup.dateLabel} at ${data.pickup.timeLabel}`, "F2", 9.5, C_INK);
  text(mid + 15, sy, `${data.returnInfo.dateLabel} at ${data.returnInfo.timeLabel}`, "F2", 9.5, C_INK);
  sy -= 12;

  text(left + 10, sy, data.pickup.locationName, "F2", 8.8, C_BUSH);
  text(mid + 15, sy, data.returnInfo.locationName, "F2", 8.8, C_BUSH);
  sy -= 11;

  if (data.pickup.address || data.returnInfo.address) {
    text(left + 10, sy, (data.pickup.address ?? "").slice(0, 44), "F1", 7.8, C_STONE);
    text(mid + 15, sy, (data.returnInfo.address ?? "").slice(0, 44), "F1", 7.8, C_STONE);
  }

  y = schedTopY - schedH - 16;

  // Charges table header
  fillBox(left, y - 5, right - left, 20, C_BUSH);
  text(left + 10, y + 1, "Itemized Rental & Service Charges", "F2", 8.5, C_WHITE);
  rightText(right - 10, y + 1, "Amount (NZD)", "F2", 8.5, C_WHITE);
  y -= 21;

  const addChargeRow = (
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

  addChargeRow(
    `Vehicle hire (${data.days} day${data.days === 1 ? "" : "s"})`,
    money(data.pricing.baseAmount),
  );

  if (data.pricing.discountAmount > 0 && data.pricing.discountLabel) {
    addChargeRow(data.pricing.discountLabel, `-${money(data.pricing.discountAmount)}`, false, undefined, C_BUSH);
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
  addChargeRow(`GST included${gstPct}`, money(data.pricing.gstAmount), false, C_PAPER, C_STONE);

  rule(y + 12, C_FOG, 0.9);
  addChargeRow("Total Rental Amount (NZD)", money(data.pricing.totalAmount), true, C_BUSH_LT, C_INK);
  addChargeRow(
    `Amount Paid (${formatPaymentLabel(data.pricing.paidAmount, data.pricing.totalAmount, data.pricing.paymentStatus)})`,
    money(data.pricing.paidAmount),
    true,
    C_BONE,
    C_BUSH,
  );

  const balanceDue = Math.max(0, data.pricing.totalAmount - data.pricing.paidAmount);
  if (balanceDue > 0) {
    addChargeRow(
      isReservedHold ? "Total Payable to Confirm Reservation" : "Remaining Balance Due at Pickup",
      money(balanceDue),
      true,
      C_RUST_LT,
      C_RUST,
    );
  }

  y -= 10;

  if (docType === "agreement") {
    text(left, y, "HIRER ACKNOWLEDGEMENT & SIGNATURES", "F2", 8.2, C_BUSH);
    y -= 13;
    const ackLines = wrapLines(
      data.vehicle
        ? `The hirer acknowledges inspecting the vehicle (${data.vehicle.make} ${data.vehicle.model}, Rego ${data.vehicle.rego}) and agrees to return it on or before ${data.returnInfo.dateLabel} at ${data.returnInfo.timeLabel} to ${data.returnInfo.locationName}.`
        : `The hirer acknowledges the rental terms for the booked category and agrees to return the vehicle on or before ${data.returnInfo.dateLabel} at ${data.returnInfo.timeLabel} to ${data.returnInfo.locationName}.`,
      94,
    );
    for (const line of ackLines) {
      text(left, y, line, "F1", 8.2, C_STONE);
      y -= 11;
    }
    y -= 18;
    cmds.push(`0.75 w ${C_STONE[0]} ${C_STONE[1]} ${C_STONE[2]} RG ${left} ${y} m ${mid - 14} ${y} l S`);
    cmds.push(`0.75 w ${C_STONE[0]} ${C_STONE[1]} ${C_STONE[2]} RG ${mid + 2} ${y} m ${right} ${y} l S`);
    y -= 11;
    text(left, y, `Primary Hirer Signature (${data.customer.name})`, "F1", 7.8, C_STONE);
    text(mid + 2, y, `Authorized Representative (${data.business.name})`, "F1", 7.8, C_STONE);
    y -= 16;
  } else if (docType === "bond") {
    text(left, y, "SECURITY BOND & LIABILITY SUMMARY", "F2", 8.2, C_BUSH);
    y -= 13;
    const bondLines = wrapLines(
      `A security bond authorisation is required in the primary driver's name at pickup and released upon on-time return in original condition. Insurance cover selected: ${
        data.pricing.insuranceAmount > 0 ? money(data.pricing.insuranceAmount) : "Standard excess terms apply"
      }.`,
      94,
    );
    for (const line of bondLines) {
      text(left, y, line, "F1", 8.2, C_STONE);
      y -= 11;
    }
    y -= 8;
  }

  if (y > 115) {
    text(left, y, "PICKUP CHECKLIST & RENTAL NOTES", "F2", 8.2, C_BUSH);
    y -= 13;
    const notes = [
      `- Bring a valid driver licence matching the primary driver name and booking reference ${data.reference} to pickup.`,
      "- A payment card in the primary driver's name is required at check-in for security bond authorisation and any remaining balance.",
      "- All amounts are in New Zealand Dollars (NZD) and include Goods and Services Tax (GST) where applicable.",
    ];
    for (const note of notes) {
      for (const line of wrapLines(note, 96)) {
        if (y < 62) break;
        text(left, y, line, "F1", 7.9, C_STONE);
        y -= 11;
      }
    }
  }

  // Footer
  rule(46, C_FOG, 0.8);
  text(
    left,
    33,
    `${data.business.name}${data.business.gstNumber ? `  |  GST ${data.business.gstNumber}` : ""}${data.business.email ? `  |  ${data.business.email}` : ""}`,
    "F1",
    7.8,
    C_STONE,
  );
  rightText(right, 33, `Ref ${data.reference}`, "F3", 7.8, C_STONE);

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
