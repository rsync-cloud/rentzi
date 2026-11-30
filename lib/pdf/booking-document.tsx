import React from "react";
import { Document, Page, Text, View } from "@react-pdf/renderer";
import { PDF_COLORS, sharedStyles, PdfLetterhead, PdfFooter } from "./letterhead";

export type BookingPdfData = {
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
    make: string;
    model: string;
    year: number;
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
  const badgeText = isReservedHold
    ? "Reservation Hold Summary"
    : "Booking Confirmation & Tax Receipt";
  const badgeVariant = isReservedHold ? "warning" : "bush";

  const gstRate = deriveGstRate(data.pricing.gstAmount, data.pricing.totalAmount);
  const gstPctLabel =
    gstRate !== null ? ` (${Math.round(gstRate * 10000) / 100}%)` : "";

  const balanceDue = Math.max(0, data.pricing.totalAmount - data.pricing.paidAmount);

  return (
    <Document
      title={`FernDrive ${isReservedHold ? "Reservation" : "Booking"} ${data.reference}`}
      author={data.business.name || "FernDrive"}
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
            <Text style={sharedStyles.sectionEyebrow}>ALLOCATED VEHICLE</Text>
            <Text style={{ fontFamily: "Times-Bold", fontSize: 12, marginBottom: 3 }}>
              {data.vehicle.make} {data.vehicle.model} ({data.vehicle.year})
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
              Amount Paid ({data.pricing.paymentStatus.replace(/_/g, " ")})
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
