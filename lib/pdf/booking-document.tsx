import React from "react";
import { Document, Page, Text, View } from "@react-pdf/renderer";
import { PDF_COLORS, sharedStyles, PdfLetterhead, PdfFooter } from "./letterhead";

export type BookingPdfDocType = "confirmation" | "invoice" | "receipt" | "agreement" | "bond";

export type BookingPdfData = {
  docType?: BookingPdfDocType;
  reference: string;
  status: string;
  issuedAtLabel: string;
  paymentDueAtLabel?: string | null;
  customer: {
    name: string;
    email: string | null;
    phone: string | null;
    licenceNumber?: string | null;
    licenceCountry?: string | null;
    licenceExpiry?: string | null;
  };
  vehicle: {
    isAllocated?: boolean;
    make: string;
    model: string;
    year: number | null;
    rego: string;
    categoryName: string;
  };
  pickup: {
    dateLabel: string;
    timeLabel: string;
    locationName: string;
    address: string | null;
    phone: string | null;
  };
  returnInfo: {
    dateLabel: string;
    timeLabel: string;
    locationName: string;
    address: string | null;
    phone: string | null;
  };
  days: number;
  pricing: {
    baseAmount: number;
    discountLabel: string | null;
    discountAmount: number;
    extrasAmount: number;
    insuranceAmount: number;
    oneWayFee: number;
    outOfHoursFee: number;
    gstAmount: number;
    totalAmount: number;
    paidAmount: number;
    paymentStatus: string;
  };
  extrasItems?: { name: string; quantity: number; amount: number }[];
  business: {
    name: string;
    gstNumber: string | null;
    email: string;
    phone: string;
  };
};

function formatPdfPaymentLabel(paidAmount: number, totalAmount: number, rawStatus: string): string {
  if (totalAmount > 0 && paidAmount >= totalAmount) {
    return "Paid Full";
  }
  if (paidAmount > 0 && paidAmount < totalAmount) {
    if (Math.abs(paidAmount * 2 - totalAmount) <= 1) {
      return "Paid Half";
    }
    return "Partially Paid";
  }
  if (paidAmount <= 0 && rawStatus === "unpaid") {
    return "Unpaid";
  }
  return rawStatus.replace(/_/g, " ");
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

function deriveGstRate(gstAmount: number, totalAmount: number): number | null {
  if (gstAmount <= 0 || totalAmount <= gstAmount) return null;
  return gstAmount / (totalAmount - gstAmount);
}

export function BookingDocument({ data }: { data: BookingPdfData }) {
  const isReservedHold = data.status === "Reserved";
  const docType: BookingPdfDocType =
    data.docType ?? (isReservedHold ? "confirmation" : "confirmation");

  const docConfig: Record<
    BookingPdfDocType,
    { badgeText: string; badgeVariant: "bush" | "rust" | "warning" }
  > = {
    confirmation: {
      badgeText: isReservedHold
        ? "Reservation Hold Summary"
        : "Booking Confirmation & Receipt",
      badgeVariant: isReservedHold ? "warning" : "bush",
    },
    invoice: {
      badgeText: "Tax Invoice",
      badgeVariant: "bush",
    },
    receipt: {
      badgeText: "Official Payment Receipt",
      badgeVariant: "bush",
    },
    agreement: {
      badgeText: "Vehicle Rental Agreement",
      badgeVariant: "rust",
    },
    bond: {
      badgeText: "Security Bond & Excess Notice",
      badgeVariant: "warning",
    },
  };

  const badgeText = docConfig[docType].badgeText;
  const badgeVariant = docConfig[docType].badgeVariant;

  const gstRate = deriveGstRate(data.pricing.gstAmount, data.pricing.totalAmount);
  const gstPctLabel =
    gstRate !== null ? ` (${Math.round(gstRate * 10000) / 100}%)` : "";

  const balanceDue = Math.max(0, data.pricing.totalAmount - data.pricing.paidAmount);

  return (
    <Document
      title={`Rentzi ${isReservedHold ? "Reservation" : "Booking"} ${data.reference}`}
      author={data.business.name || "Rentzi"}
    >
      <Page size="A4" style={sharedStyles.page}>
        <PdfLetterhead
          businessName={data.business.name}
          gstNumber={data.business.gstNumber}
          email={data.business.email}
          phone={data.business.phone}
          badgeText={badgeText}
          badgeVariant={badgeVariant}
          reference={data.reference}
          issuedAtLabel={data.issuedAtLabel}
          secondaryMetaLabel={
            isReservedHold && data.paymentDueAtLabel
              ? `Hold expires: ${data.paymentDueAtLabel}`
              : `Status: ${data.status}`
          }
        />

        {/* Primary Driver & Assigned Vehicle */}
        <View style={sharedStyles.twoCol}>
          <View style={sharedStyles.colHalf}>
            <Text style={sharedStyles.sectionEyebrow}>PRIMARY DRIVER DETAILS</Text>
            <Text style={{ fontFamily: "Times-Bold", fontSize: 12, marginBottom: 3 }}>
              {data.customer.name}
            </Text>
            {data.customer.email && (
              <Text style={{ color: PDF_COLORS.stone, fontSize: 8.5 }}>{data.customer.email}</Text>
            )}
            {data.customer.phone && (
              <Text style={{ color: PDF_COLORS.stone, fontSize: 8.5, marginTop: 1.5 }}>
                Phone: {data.customer.phone}
              </Text>
            )}
            {data.customer.licenceNumber && (
              <Text style={{ fontFamily: "Courier", fontSize: 8.5, marginTop: 4, color: PDF_COLORS.ink }}>
                Licence: {data.customer.licenceNumber}
                {data.customer.licenceCountry ? ` (${data.customer.licenceCountry})` : ""}
                {data.customer.licenceExpiry ? ` · Exp ${data.customer.licenceExpiry}` : ""}
              </Text>
            )}
          </View>

          <View style={sharedStyles.colHalf}>
            <Text style={sharedStyles.sectionEyebrow}>
              {data.vehicle.isAllocated === false ? "BOOKED VEHICLE CATEGORY" : "ALLOCATED VEHICLE"}
            </Text>
            <Text style={{ fontFamily: "Times-Bold", fontSize: 12, marginBottom: 3 }}>
              {data.vehicle.make} {data.vehicle.model}
              {data.vehicle.year ? ` (${data.vehicle.year})` : ""}
            </Text>
            <Text style={{ fontFamily: "Courier-Bold", fontSize: 9.5, color: PDF_COLORS.bush }}>
              Rego: {data.vehicle.rego}
            </Text>
            <Text style={{ color: PDF_COLORS.stone, fontSize: 8.5, marginTop: 2 }}>
              Category: {data.vehicle.categoryName} · {data.days} rental day{data.days === 1 ? "" : "s"}
            </Text>
          </View>
        </View>

        {/* Pickup & Return Itinerary */}
        <View style={sharedStyles.twoCol}>
          <View style={sharedStyles.colHalf}>
            <Text style={sharedStyles.sectionEyebrow}>PICKUP DETAILS</Text>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 9.5 }}>
              {data.pickup.dateLabel} at {data.pickup.timeLabel}
            </Text>
            <Text style={{ color: PDF_COLORS.bush, fontFamily: "Helvetica-Bold", fontSize: 9, marginTop: 3 }}>
              {data.pickup.locationName}
            </Text>
            {data.pickup.address && (
              <Text style={{ color: PDF_COLORS.stone, fontSize: 8, marginTop: 1.5 }}>
                {data.pickup.address}
              </Text>
            )}
            {data.pickup.phone && (
              <Text style={{ color: PDF_COLORS.stone, fontSize: 8, marginTop: 1.5 }}>
                Branch Desk: {data.pickup.phone}
              </Text>
            )}
          </View>

          <View style={sharedStyles.colHalf}>
            <Text style={sharedStyles.sectionEyebrow}>RETURN DETAILS</Text>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 9.5 }}>
              {data.returnInfo.dateLabel} at {data.returnInfo.timeLabel}
            </Text>
            <Text style={{ color: PDF_COLORS.bush, fontFamily: "Helvetica-Bold", fontSize: 9, marginTop: 3 }}>
              {data.returnInfo.locationName}
            </Text>
            {data.returnInfo.address && (
              <Text style={{ color: PDF_COLORS.stone, fontSize: 8, marginTop: 1.5 }}>
                {data.returnInfo.address}
              </Text>
            )}
            {data.returnInfo.phone && (
              <Text style={{ color: PDF_COLORS.stone, fontSize: 8, marginTop: 1.5 }}>
                Branch Desk: {data.returnInfo.phone}
              </Text>
            )}
          </View>
        </View>

        {docType === "invoice" && (
          <View style={[sharedStyles.card, { backgroundColor: PDF_COLORS.paper }]}>
            <Text style={sharedStyles.sectionEyebrow}>TAX INVOICE SUMMARY</Text>
            <Text style={{ fontSize: 8.5, color: PDF_COLORS.ink, lineHeight: 1.45 }}>
              Tax Invoice for booking reference {data.reference}. All listed charges are stated in NZD and include applicable Goods and Services Tax (GST).
            </Text>
          </View>
        )}

        {docType === "receipt" && (
          <View style={[sharedStyles.card, { backgroundColor: PDF_COLORS.bushLight, borderColor: PDF_COLORS.bush }]}>
            <Text style={[sharedStyles.sectionEyebrow, { color: PDF_COLORS.bush }]}>PAYMENT RECEIPT RECORD</Text>
            <Text style={{ fontSize: 8.5, color: PDF_COLORS.ink, lineHeight: 1.45 }}>
              Amount settled to date: {money(data.pricing.paidAmount)} (Payment status: {formatPdfPaymentLabel(data.pricing.paidAmount, data.pricing.totalAmount, data.pricing.paymentStatus)}) · Remaining balance: {money(balanceDue)}.
            </Text>
          </View>
        )}

        {/* Itemized Charges & Payment Table */}
        <View
          style={{
            borderWidth: 1,
            borderColor: PDF_COLORS.fog,
            borderRadius: 4,
            overflow: "hidden",
            marginBottom: 12,
          }}
        >
          <View style={sharedStyles.tableHeader}>
            <Text style={sharedStyles.tableHeaderText}>Itemized Rental &amp; Service Charges</Text>
            <Text style={sharedStyles.tableHeaderText}>Amount (NZD)</Text>
          </View>

          <View style={sharedStyles.tableRow}>
            <Text>
              Vehicle hire ({data.days} day{data.days === 1 ? "" : "s"})
            </Text>
            <Text style={{ fontFamily: "Courier" }}>{money(data.pricing.baseAmount)}</Text>
          </View>

          {data.pricing.discountAmount > 0 && data.pricing.discountLabel && (
            <View style={sharedStyles.tableRow}>
              <Text style={{ color: PDF_COLORS.success }}>{data.pricing.discountLabel}</Text>
              <Text style={{ fontFamily: "Courier", color: PDF_COLORS.success }}>
                -{money(data.pricing.discountAmount)}
              </Text>
            </View>
          )}

          {data.extrasItems && data.extrasItems.length > 0 ? (
            data.extrasItems.map((item, idx) => (
              <View key={idx} style={sharedStyles.tableRow}>
                <Text>
                  Extra: {item.name} {item.quantity > 1 ? `(x${item.quantity})` : ""}
                </Text>
                <Text style={{ fontFamily: "Courier" }}>{money(item.amount)}</Text>
              </View>
            ))
          ) : data.pricing.extrasAmount > 0 ? (
            <View style={sharedStyles.tableRow}>
              <Text>Optional extras &amp; additional driver</Text>
              <Text style={{ fontFamily: "Courier" }}>{money(data.pricing.extrasAmount)}</Text>
            </View>
          ) : null}

          {data.pricing.insuranceAmount > 0 && (
            <View style={sharedStyles.tableRow}>
              <Text>Insurance &amp; excess protection</Text>
              <Text style={{ fontFamily: "Courier" }}>{money(data.pricing.insuranceAmount)}</Text>
            </View>
          )}

          {data.pricing.oneWayFee > 0 && (
            <View style={sharedStyles.tableRow}>
              <Text>One-way return relocation fee</Text>
              <Text style={{ fontFamily: "Courier" }}>{money(data.pricing.oneWayFee)}</Text>
            </View>
          )}

          {data.pricing.outOfHoursFee > 0 && (
            <View style={sharedStyles.tableRow}>
              <Text>Out-of-hours service fee</Text>
              <Text style={{ fontFamily: "Courier" }}>{money(data.pricing.outOfHoursFee)}</Text>
            </View>
          )}

          <View style={[sharedStyles.tableRow, { backgroundColor: PDF_COLORS.paper }]}>
            <Text style={{ color: PDF_COLORS.stone, fontSize: 8.5 }}>
              GST included{gstPctLabel}
            </Text>
            <Text style={{ fontFamily: "Courier", color: PDF_COLORS.stone, fontSize: 8.5 }}>
              {money(data.pricing.gstAmount)}
            </Text>
          </View>

          <View style={sharedStyles.totalBand}>
            <Text style={sharedStyles.totalLabel}>Total Rental Amount (NZD)</Text>
            <Text style={sharedStyles.totalValue}>{money(data.pricing.totalAmount)}</Text>
          </View>

          <View style={[sharedStyles.tableRow, { backgroundColor: PDF_COLORS.bushLight }]}>
            <Text style={{ fontFamily: "Helvetica-Bold", color: PDF_COLORS.bush }}>
              Amount Paid ({formatPdfPaymentLabel(data.pricing.paidAmount, data.pricing.totalAmount, data.pricing.paymentStatus)})
            </Text>
            <Text style={{ fontFamily: "Courier-Bold", color: PDF_COLORS.bush }}>
              {money(data.pricing.paidAmount)}
            </Text>
          </View>

          {balanceDue > 0 && (
            <View style={[sharedStyles.tableRow, { backgroundColor: PDF_COLORS.rustLight, borderBottomWidth: 0 }]}>
              <Text style={{ fontFamily: "Helvetica-Bold", color: PDF_COLORS.rust }}>
                {isReservedHold ? "Total Payable to Confirm Reservation" : "Remaining Balance Due at Pickup"}
              </Text>
              <Text style={{ fontFamily: "Courier-Bold", color: PDF_COLORS.rust }}>
                {money(balanceDue)}
              </Text>
            </View>
          )}
        </View>

        {docType === "bond" && (
          <View style={[sharedStyles.card, { backgroundColor: PDF_COLORS.paper }]}>
            <Text style={sharedStyles.sectionEyebrow}>SECURITY BOND &amp; LIABILITY SUMMARY</Text>
            <Text style={{ fontSize: 8.5, color: PDF_COLORS.ink, lineHeight: 1.45 }}>
              • A security bond hold/authorisation is required in the primary driver&apos;s name at pickup and released upon on-time return in original condition.
            </Text>
            <Text style={{ fontSize: 8.5, color: PDF_COLORS.stone, lineHeight: 1.45, marginTop: 2.5 }}>
              • Insurance cover selected: {data.pricing.insuranceAmount > 0 ? money(data.pricing.insuranceAmount) : "Standard excess terms apply"}. Any damage, fuel, or late fees are settled against bond/account per rental terms.
            </Text>
          </View>
        )}

        {docType === "agreement" && (
          <View style={[sharedStyles.card, { backgroundColor: PDF_COLORS.paper }]}>
            <Text style={sharedStyles.sectionEyebrow}>HIRER ACKNOWLEDGEMENT &amp; SIGNATURES</Text>
            <Text style={{ fontSize: 8.5, color: PDF_COLORS.stone, lineHeight: 1.45 }}>
              The hirer acknowledges inspecting the vehicle ({data.vehicle.make} {data.vehicle.model}, Rego {data.vehicle.rego}) and agrees to return it on or before {data.returnInfo.dateLabel} at {data.returnInfo.timeLabel} to {data.returnInfo.locationName}.
            </Text>
            <View style={{ flexDirection: "row", gap: 16, marginTop: 14 }}>
              <View style={{ flex: 1, borderTopWidth: 1, borderTopColor: PDF_COLORS.stone, paddingTop: 4 }}>
                <Text style={{ fontSize: 8, color: PDF_COLORS.stone }}>Primary Hirer Signature ({data.customer.name})</Text>
              </View>
              <View style={{ flex: 1, borderTopWidth: 1, borderTopColor: PDF_COLORS.stone, paddingTop: 4 }}>
                <Text style={{ fontSize: 8, color: PDF_COLORS.stone }}>Authorized Representative ({data.business.name})</Text>
              </View>
            </View>
          </View>
        )}

        {/* Pickup Checklist & Terms */}
        <View style={[sharedStyles.card, { backgroundColor: PDF_COLORS.bone }]}>
          <Text style={sharedStyles.sectionEyebrow}>PICKUP CHECKLIST &amp; RENTAL TERMS</Text>
          <Text style={{ fontSize: 8.5, color: PDF_COLORS.ink, lineHeight: 1.45 }}>
            • Please present a valid full driver licence matching the primary driver name and booking reference {data.reference} at vehicle collection.
          </Text>
          <Text style={{ fontSize: 8.5, color: PDF_COLORS.stone, lineHeight: 1.45, marginTop: 2.5 }}>
            • A valid payment card in the primary driver&apos;s name is required at check-in for the security bond and any remaining balance.
          </Text>
          <Text style={{ fontSize: 8.5, color: PDF_COLORS.stone, lineHeight: 1.45, marginTop: 2.5 }}>
            • All amounts are stated in New Zealand Dollars (NZD) and include Goods and Services Tax (GST) where applicable.
          </Text>
        </View>

        <PdfFooter
          businessName={data.business.name}
          gstNumber={data.business.gstNumber}
          email={data.business.email}
          phone={data.business.phone}
        />
      </Page>
    </Document>
  );
}
