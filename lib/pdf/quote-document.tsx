import React from "react";
import { Document, Page, Text, View } from "@react-pdf/renderer";
import { PDF_COLORS, sharedStyles, PdfLetterhead, PdfFooter } from "./letterhead";

export type QuoteData = {
  reference: string;
  fullName: string;
  email: string;
  phone: string;
  pickupLocationName: string;
  returnLocationName: string;
  pickupDateLabel: string;
  pickupTimeLabel: string;
  returnDateLabel: string;
  returnTimeLabel: string;
  categoryName: string;
  days: number;
  baseAmount: number;
  discountLabel: string | null;
  discountAmount: number;
  gstAmount: number;
  totalAmount: number;
  expiresAtLabel: string;
  issuedAtLabel: string;
  business: {
    name: string;
    gstNumber: string | null;
    email: string;
    phone: string;
    address: string;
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

function formatRate(rate: number): string {
  const pct = Math.round(rate * 10000) / 100;
  return `${pct}%`;
}

export function QuoteDocument({ data }: { data: QuoteData }) {
  const oohFee = Math.max(0, data.totalAmount - data.baseAmount + data.discountAmount);
  const gstRate = deriveGstRate(data.gstAmount, data.totalAmount);

  return (
    <Document title={`Rentzi Quote ${data.reference}`} author={data.business.name || "Rentzi"}>
      <Page size="A4" style={sharedStyles.page}>
        <PdfLetterhead
          businessName={data.business.name}
          gstNumber={data.business.gstNumber}
          email={data.business.email}
          phone={data.business.phone}
          address={data.business.address}
          badgeText="Rental Estimate / Quote"
          badgeVariant="rust"
          reference={data.reference}
          issuedAtLabel={data.issuedAtLabel}
          secondaryMetaLabel={`Valid until: ${data.expiresAtLabel}`}
        />

        <View style={sharedStyles.twoCol}>
          <View style={sharedStyles.colHalf}>
            <Text style={sharedStyles.sectionEyebrow}>PREPARED FOR</Text>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 12.5, marginBottom: 3 }}>
              {data.fullName}
            </Text>
            <Text style={{ color: PDF_COLORS.stone, fontSize: 9 }}>{data.email}</Text>
            <Text style={{ color: PDF_COLORS.stone, fontSize: 9, marginTop: 2 }}>{data.phone}</Text>
          </View>

          <View style={sharedStyles.colHalf}>
            <Text style={sharedStyles.sectionEyebrow}>VEHICLE CATEGORY &amp; TERM</Text>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 12.5, marginBottom: 3 }}>
              {data.categoryName}
            </Text>
            <Text style={{ color: PDF_COLORS.stone, fontSize: 9 }}>
              Duration: <Text style={{ color: PDF_COLORS.ink, fontFamily: "Helvetica-Bold" }}>{data.days} day{data.days === 1 ? "" : "s"}</Text>
            </Text>
            <Text style={{ color: PDF_COLORS.stone, fontSize: 9, marginTop: 2 }}>
              Quote expires: <Text style={{ color: PDF_COLORS.rust, fontFamily: "Helvetica-Bold" }}>{data.expiresAtLabel}</Text>
            </Text>
          </View>
        </View>

        <View style={sharedStyles.twoCol}>
          <View style={sharedStyles.colHalf}>
            <Text style={sharedStyles.sectionEyebrow}>PICKUP SCHEDULE</Text>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 10 }}>
              {data.pickupDateLabel} at {data.pickupTimeLabel}
            </Text>
            <Text style={{ color: PDF_COLORS.bush, fontSize: 9, marginTop: 3, fontFamily: "Helvetica-Bold" }}>
              {data.pickupLocationName}
            </Text>
          </View>

          <View style={sharedStyles.colHalf}>
            <Text style={sharedStyles.sectionEyebrow}>RETURN SCHEDULE</Text>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 10 }}>
              {data.returnDateLabel} at {data.returnTimeLabel}
            </Text>
            <Text style={{ color: PDF_COLORS.bush, fontSize: 9, marginTop: 3, fontFamily: "Helvetica-Bold" }}>
              {data.returnLocationName}
            </Text>
          </View>
        </View>

        <View style={{ borderWidth: 1, borderColor: PDF_COLORS.fog, borderRadius: 4, overflow: "hidden", marginBottom: 12 }}>
          <View style={sharedStyles.tableHeader}>
            <Text style={sharedStyles.tableHeaderText}>Estimated Charge Description</Text>
            <Text style={sharedStyles.tableHeaderText}>Amount (NZD)</Text>
          </View>

          <View style={sharedStyles.tableRow}>
            <Text>
              {data.categoryName} base rental ({data.days} day{data.days === 1 ? "" : "s"})
            </Text>
            <Text style={{ fontFamily: "Helvetica" }}>{money(data.baseAmount)}</Text>
          </View>

          {data.discountAmount > 0 && data.discountLabel && (
            <View style={sharedStyles.tableRow}>
              <Text style={{ color: PDF_COLORS.success }}>{data.discountLabel}</Text>
              <Text style={{ fontFamily: "Helvetica", color: PDF_COLORS.success }}>
                -{money(data.discountAmount)}
              </Text>
            </View>
          )}

          {oohFee > 0 && (
            <View style={sharedStyles.tableRow}>
              <Text>Out-of-hours pickup/return fee</Text>
              <Text style={{ fontFamily: "Helvetica" }}>{money(oohFee)}</Text>
            </View>
          )}

          <View style={[sharedStyles.tableRow, { backgroundColor: PDF_COLORS.paper }]}>
            <Text style={{ color: PDF_COLORS.stone, fontSize: 8.5 }}>
              GST included{gstRate !== null ? ` (${formatRate(gstRate)})` : ""}
            </Text>
            <Text style={{ fontFamily: "Helvetica", color: PDF_COLORS.stone, fontSize: 8.5 }}>
              {money(data.gstAmount)}
            </Text>
          </View>

          <View style={sharedStyles.totalBand}>
            <Text style={sharedStyles.totalLabel}>Estimated Total (GST Inclusive)</Text>
            <Text style={sharedStyles.totalValue}>{money(data.totalAmount)}</Text>
          </View>
        </View>

        <View style={[sharedStyles.card, { backgroundColor: PDF_COLORS.bone }]}>
          <Text style={sharedStyles.sectionEyebrow}>IMPORTANT QUOTE NOTES &amp; CONDITIONS</Text>
          <Text style={{ fontSize: 8.5, color: PDF_COLORS.stone, lineHeight: 1.45 }}>
            1. This document is an itemized rental estimate and does not reserve a vehicle until a booking is confirmed.
          </Text>
          <Text style={{ fontSize: 8.5, color: PDF_COLORS.stone, lineHeight: 1.45, marginTop: 3 }}>
            2. Optional extras (child seats, GPS, additional drivers, excess reduction insurance) and one-way relocation fees are calculated at checkout.
          </Text>
          <Text style={{ fontSize: 8.5, color: PDF_COLORS.rust, fontFamily: "Helvetica-Bold", lineHeight: 1.45, marginTop: 4 }}>
            3. Rates, promotional discounts, and fleet availability are guaranteed only upon booking confirmation prior to {data.expiresAtLabel}.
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
