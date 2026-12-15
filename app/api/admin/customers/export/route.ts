export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { requireRead } from "@/lib/auth/guard";
import { getCustomersList } from "@/lib/admin/customers-data";

function escapeXml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function fmtIsoDate(d: Date | string | null | undefined): string {
  if (!d) return "";
  const dt = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toISOString().slice(0, 10);
}

export async function GET(req: NextRequest) {
  const auth = await requireRead();
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const q = req.nextUrl.searchParams.get("q") ?? undefined;
  const { items: customers } = await getCustomersList(q, { page: 1, pageSize: 200 });

  const headers = [
    "ID",
    "First Name",
    "Last Name",
    "Full Name",
    "Email",
    "Phone",
    "Date of Birth",
    "Country",
    "Address 1",
    "Address 2",
    "City",
    "Postcode",
    "Licence Number",
    "Licence Country",
    "Licence Class",
    "Licence Expiry",
    "SMS Opt-In",
    "Marketing Opt-In",
    "Bookings Count",
    "Lifetime Value (NZD)",
    "Last Booking",
    "Created At",
    "Notes",
  ];

  const headerCells = headers
    .map((h) => `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
    .join("");

  const dataRows = customers
    .map((c) => {
      const vals: Array<{ type: "String" | "Number"; value: string | number }> = [
        { type: "String", value: c.id },
        { type: "String", value: c.firstName },
        { type: "String", value: c.lastName },
        { type: "String", value: c.name },
        { type: "String", value: c.email ?? "" },
        { type: "String", value: c.phone },
        { type: "String", value: fmtIsoDate(c.dob) },
        { type: "String", value: c.country ?? "" },
        { type: "String", value: c.address1 ?? "" },
        { type: "String", value: c.address2 ?? "" },
        { type: "String", value: c.city ?? "" },
        { type: "String", value: c.postcode ?? "" },
        { type: "String", value: c.licenceNumber ?? "" },
        { type: "String", value: c.licenceCountry ?? "" },
        { type: "String", value: c.licenceClass ?? "" },
        { type: "String", value: fmtIsoDate(c.licenceExpiry) },
        { type: "String", value: c.smsOptIn ? "Yes" : "No" },
        { type: "String", value: c.marketingOptIn ? "Yes" : "No" },
        { type: "Number", value: c.bookingsCount },
        { type: "Number", value: Number((c.lifetimeValue / 100).toFixed(2)) },
        { type: "String", value: fmtIsoDate(c.lastBookingAt) },
        { type: "String", value: fmtIsoDate(c.createdAt) },
        { type: "String", value: c.notes ?? "" },
      ];

      const cells = vals
        .map(
          (cell) =>
            `<Cell><Data ss:Type="${cell.type}">${escapeXml(cell.value)}</Data></Cell>`,
        )
        .join("");

      return `<Row>${cells}</Row>`;
    })
    .join("");

  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
  </Style>
  <Style ss:ID="Header">
   <Font ss:Bold="1"/>
   <Interior ss:Color="#EFECE6" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="Customers">
  <Table>
   <Row>${headerCells}</Row>
   ${dataRows}
  </Table>
 </Worksheet>
</Workbook>`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.ms-excel; charset=utf-8",
      "Content-Disposition": 'attachment; filename="rentzi-customers.xls"',
    },
  });
}
