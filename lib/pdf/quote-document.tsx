import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";

const COLORS = {
  ink: "#1C1B18",
  bone: "#F7F4EE",
  white: "#FFFFFF",
  fog: "#D6D2C7",
  stone: "#7A756C",
  bush: "#2A4D3A",
  rust: "#B8542A",
};

const styles = StyleSheet.create({
  page: { padding: 40, backgroundColor: COLORS.bone, fontSize: 10, color: COLORS.ink, fontFamily: "Helvetica" },
  eyebrow: { fontSize: 8, letterSpacing: 1.5, color: COLORS.rust, textTransform: "uppercase", marginBottom: 6 },
  h1: { fontFamily: "Times-Roman", fontSize: 24, fontWeight: 600, color: COLORS.ink, marginBottom: 4 },
  h2: { fontFamily: "Times-Roman", fontSize: 14, color: COLORS.ink, marginBottom: 8 },
  muted: { color: COLORS.stone },
  mono: { fontFamily: "Courier" },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24 },
  card: { backgroundColor: COLORS.white, borderColor: COLORS.fog, borderWidth: 1, padding: 14, marginBottom: 12 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  separator: { borderTopWidth: 1, borderTopColor: COLORS.fog, marginTop: 6, paddingTop: 6 },
  total: { fontFamily: "Courier-Bold", fontSize: 14, color: COLORS.ink },
  discount: { color: "#4A7C59" },
  footer: { marginTop: 24, paddingTop: 12, borderTopWidth: 1, borderTopColor: COLORS.fog, fontSize: 8, color: COLORS.stone, lineHeight: 1.5 },
});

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
  return new Intl.NumberFormat("en-NZ", {
    style: "currency",
    currency: "NZD",
    minimumFractionDigits: 2,
  }).format(cents / 100) + " NZD";
}

// Derive the effective GST rate from a quote snapshot.
// gst = total * r / (1 + r)  =>  r = gst / (total - gst).
// Falls back to null if the numbers are zero or inconsistent.
function deriveGstRate(gstAmount: number, totalAmount: number): number | null {
  if (gstAmount <= 0 || totalAmount <= gstAmount) return null;
  return gstAmount / (totalAmount - gstAmount);
}

function formatRate(rate: number): string {
  const pct = Math.round(rate * 10000) / 100;
  return `${pct}%`;
}

export function QuoteDocument({ data }: { data: QuoteData }) {
  // Derive OOH / other misc fees from the totals. Quote rows only store
  // base + discount + gst + total, so any remaining amount is OOH fees.
  const oohFee = Math.max(0, data.totalAmount - data.baseAmount + data.discountAmount);
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.eyebrow}>FERNDRIVE</Text>
            <Text style={styles.h1}>Quote</Text>
            <Text style={{ ...styles.mono, fontSize: 10, marginTop: 4 }}>{data.reference}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.muted}>Issued {data.issuedAtLabel}</Text>
            <Text style={styles.muted}>Valid until {data.expiresAtLabel}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.eyebrow}>PREPARED FOR</Text>
          <Text style={{ ...styles.h2, marginBottom: 2 }}>{data.fullName}</Text>
          <Text style={styles.muted}>{data.email}</Text>
          <Text style={styles.muted}>{data.phone}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.eyebrow}>RENTAL DETAILS</Text>
          <View style={styles.row}>
            <Text style={styles.muted}>Category</Text>
            <Text>{data.categoryName}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.muted}>Pickup</Text>
            <Text>{data.pickupDateLabel} at {data.pickupTimeLabel} - {data.pickupLocationName}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.muted}>Return</Text>
            <Text>{data.returnDateLabel} at {data.returnTimeLabel} - {data.returnLocationName}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.muted}>Duration</Text>
            <Text>{data.days} day{data.days === 1 ? "" : "s"}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.eyebrow}>ESTIMATED PRICE</Text>
          <View style={styles.row}>
            <Text style={styles.muted}>Base rate x {data.days} day{data.days === 1 ? "" : "s"}</Text>
            <Text style={styles.mono}>{money(data.baseAmount)}</Text>
          </View>
          {data.discountAmount > 0 && data.discountLabel && (
            <View style={styles.row}>
              <Text style={styles.discount}>{data.discountLabel}</Text>
              <Text style={{ ...styles.mono, ...styles.discount }}>-{money(data.discountAmount)}</Text>
            </View>
          )}
          {oohFee > 0 && (
            <View style={styles.row}>
              <Text style={styles.muted}>Out-of-hours fees</Text>
              <Text style={styles.mono}>{money(oohFee)}</Text>
            </View>
          )}
          <View style={styles.row}>
            <Text style={styles.muted}>
              GST included
              {(() => {
                const r = deriveGstRate(data.gstAmount, data.totalAmount);
                return r !== null ? ` (${formatRate(r)})` : "";
              })()}
            </Text>
            <Text style={{ ...styles.mono, color: COLORS.stone }}>{money(data.gstAmount)}</Text>
          </View>
          <View style={{ ...styles.row, ...styles.separator }}>
            <Text style={styles.total}>Total (NZD)</Text>
            <Text style={styles.total}>{money(data.totalAmount)}</Text>
          </View>
        </View>

        <View style={styles.footer}>
          <Text>
            This is an estimate, not a booking. Prices assume the {data.categoryName.toLowerCase()} category and include GST.
            Extras (GPS, child seat, additional driver, insurance cover) and one-way fees are quoted at booking.
            Actual vehicle may vary by availability at time of hire.
          </Text>
          <Text style={{ marginTop: 6, fontWeight: 600, color: COLORS.rust }}>
            The final rate, applicable discounts, and vehicle availability are confirmed at the time of booking.
            This estimate may change if rates or promotions have been updated between quote and booking.
          </Text>
          <Text style={{ marginTop: 6 }}>
            To book: visit {data.business.name.toLowerCase().replace(/\s+/g, "")}.co.nz or call {data.business.phone}.
            Quote valid until {data.expiresAtLabel}.
          </Text>
          <Text style={{ marginTop: 6 }}>
            {data.business.name}{data.business.gstNumber ? ` - GST No. ${data.business.gstNumber}` : ""} - {data.business.email} - {data.business.phone}
          </Text>
        </View>
      </Page>
    </Document>
  );
}
