import React from "react";
import { View, Text, Svg, Path, Circle, StyleSheet } from "@react-pdf/renderer";

export const PDF_COLORS = {
  ink: "#1C1B18",
  bone: "#F7F4EE",
  paper: "#FCFBF8",
  white: "#FFFFFF",
  fog: "#D6D2C7",
  stone: "#6E695F",
  bush: "#2A4D3A",
  bushLight: "#EBF1ED",
  rust: "#B8542A",
  rustLight: "#F9EDE7",
  success: "#2F6B43",
  warning: "#9A6314",
};

export const sharedStyles = StyleSheet.create({
  page: {
    paddingTop: 34,
    paddingBottom: 56,
    paddingHorizontal: 38,
    backgroundColor: PDF_COLORS.white,
    fontSize: 9.5,
    color: PDF_COLORS.ink,
    fontFamily: "Helvetica",
  },
  letterheadWrap: {
    borderBottomWidth: 2,
    borderBottomColor: PDF_COLORS.bush,
    paddingBottom: 14,
    marginBottom: 16,
  },
  letterheadTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  brandLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  logoBox: {
    width: 38,
    height: 38,
    borderRadius: 7,
    backgroundColor: PDF_COLORS.bush,
    alignItems: "center",
    justifyContent: "center",
  },
  brandTitle: {
    fontFamily: "Helvetica-Bold",
    fontSize: 19,
    color: PDF_COLORS.ink,
    letterSpacing: 0.5,
  },
  brandTagline: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    color: PDF_COLORS.rust,
    marginTop: 1.5,
    letterSpacing: 0.9,
    textTransform: "uppercase",
  },
  brandMeta: {
    fontSize: 8,
    color: PDF_COLORS.stone,
    marginTop: 3,
  },
  docRight: {
    alignItems: "flex-end",
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 3,
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 0.9,
    textTransform: "uppercase",
    marginBottom: 5,
  },
  refText: {
    fontFamily: "Courier-Bold",
    fontSize: 11.5,
    color: PDF_COLORS.ink,
  },
  metaLine: {
    fontSize: 8,
    color: PDF_COLORS.stone,
    marginTop: 2.5,
  },
  sectionEyebrow: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 1.1,
    color: PDF_COLORS.rust,
    textTransform: "uppercase",
    marginBottom: 5,
  },
  card: {
    backgroundColor: PDF_COLORS.paper,
    borderColor: PDF_COLORS.fog,
    borderWidth: 1,
    borderRadius: 5,
    padding: 12,
    marginBottom: 10,
  },
  twoCol: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 10,
  },
  colHalf: {
    flex: 1,
    backgroundColor: PDF_COLORS.paper,
    borderColor: PDF_COLORS.fog,
    borderWidth: 1,
    borderRadius: 5,
    padding: 12,
  },
  tableHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: PDF_COLORS.bone,
    borderTopWidth: 1,
    borderTopColor: PDF_COLORS.fog,
    borderBottomWidth: 1,
    borderBottomColor: PDF_COLORS.fog,
    paddingVertical: 6.5,
    paddingHorizontal: 10,
  },
  tableHeaderText: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 0.8,
    color: PDF_COLORS.stone,
    textTransform: "uppercase",
  },
  tableRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6.5,
    paddingHorizontal: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: PDF_COLORS.fog,
  },
  totalBand: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: PDF_COLORS.bush,
    borderRadius: 4,
    marginTop: 6,
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
  totalLabel: {
    fontFamily: "Helvetica-Bold",
    fontSize: 10.5,
    color: PDF_COLORS.white,
  },
  totalValue: {
    fontFamily: "Courier-Bold",
    fontSize: 12.5,
    color: PDF_COLORS.white,
  },
  footerFixed: {
    position: "absolute",
    bottom: 22,
    left: 38,
    right: 38,
    borderTopWidth: 1,
    borderTopColor: PDF_COLORS.fog,
    paddingTop: 7,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: PDF_COLORS.stone,
  },
});

export function PdfLetterhead({
  businessName,
  gstNumber,
  email,
  phone,
  address,
  badgeText,
  badgeVariant = "bush",
  reference,
  issuedAtLabel,
  secondaryMetaLabel,
}: {
  businessName: string;
  gstNumber?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  badgeText: string;
  badgeVariant?: "bush" | "rust" | "warning";
  reference: string;
  issuedAtLabel: string;
  secondaryMetaLabel?: string;
}) {
  const badgeStyle =
    badgeVariant === "rust"
      ? { backgroundColor: PDF_COLORS.rustLight, color: PDF_COLORS.rust }
      : badgeVariant === "warning"
      ? { backgroundColor: "#FDF4E3", color: PDF_COLORS.warning }
      : { backgroundColor: PDF_COLORS.bushLight, color: PDF_COLORS.bush };

  const contactBits = [
    gstNumber ? `GST No. ${gstNumber}` : null,
    phone || null,
    email || null,
  ].filter(Boolean);

  return (
    <View style={sharedStyles.letterheadWrap}>
      <View style={sharedStyles.letterheadTop}>
        <View style={sharedStyles.brandLeft}>
          <View style={sharedStyles.logoBox}>
            <Svg width="22" height="22" viewBox="0 0 24 24">
              <Path
                d="M4 17 L10 6 H14 L20 17 Z"
                fill="none"
                stroke="#F7F4EE"
                strokeWidth="1.8"
              />
              <Path
                d="M12 7 V17"
                stroke="#B8542A"
                strokeWidth="1.8"
              />
              <Circle cx="12" cy="19.5" r="1.4" fill="#F7F4EE" />
            </Svg>
          </View>
          <View>
            <Text style={sharedStyles.brandTitle}>{businessName || "Rentzi Limited NZ"}</Text>
            <Text style={sharedStyles.brandTagline}>Aotearoa New Zealand Vehicle Hire</Text>
            {contactBits.length > 0 && (
              <Text style={sharedStyles.brandMeta}>{contactBits.join("  |  ")}</Text>
            )}
            {address ? <Text style={sharedStyles.brandMeta}>{address}</Text> : null}
          </View>
        </View>

        <View style={sharedStyles.docRight}>
          <View style={[sharedStyles.badge, badgeStyle]}>
            <Text>{badgeText}</Text>
          </View>
          <Text style={sharedStyles.refText}>Ref: {reference}</Text>
          <Text style={sharedStyles.metaLine}>Issued: {issuedAtLabel}</Text>
          {secondaryMetaLabel ? (
            <Text style={sharedStyles.metaLine}>{secondaryMetaLabel}</Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

export function PdfFooter({
  businessName,
  gstNumber,
  email,
  phone,
}: {
  businessName: string;
  gstNumber?: string | null;
  email?: string | null;
  phone?: string | null;
}) {
  const left = [
    businessName || "Rentzi Limited NZ",
    gstNumber ? `GST ${gstNumber}` : null,
    email || null,
    phone || null,
  ]
    .filter(Boolean)
    .join("  |  ");

  return (
    <View style={sharedStyles.footerFixed} fixed>
      <Text>{left}</Text>
      <Text
        render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
      />
    </View>
  );
}
