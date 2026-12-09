import { renderToBuffer } from "@react-pdf/renderer";
import { prisma } from "@/lib/prisma";
import { getBusinessInfo } from "@/lib/settings";
import { fmtNZ, fmtNZTime } from "@/lib/nz-time";
import { computeDays } from "@/lib/pricing";
import { BookingDocument, type BookingPdfData, type BookingPdfDocType } from "./booking-document";

export async function generateBookingPdfBuffer(
  bookingId: string,
  docType: BookingPdfDocType = "confirmation",
): Promise<{
  buffer: Buffer;
  reference: string;
  status: string;
} | null> {
  const [booking, business] = await Promise.all([
    prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        vehicle: { include: { category: true } },
        category: true,
        pickupLocation: true,
        returnLocation: true,
        items: { include: { extra: true } },
        customer: true,
      },
    }),
    getBusinessInfo(),
  ]);

  if (!booking || (!booking.vehicle && !booking.category)) return null;

  const driver = (booking.driverJson ?? {}) as Record<string, string>;
  const customerName =
    booking.guestName?.trim() ||
    (booking.customer
      ? `${booking.customer.firstName} ${booking.customer.lastName}`.trim()
      : "") ||
    "Valued Customer";

  const data: BookingPdfData = {
    docType,
    reference: booking.reference,
    status: booking.status,
    issuedAtLabel: fmtNZ(new Date()),
    paymentDueAtLabel: booking.paymentDueAt
      ? `${fmtNZ(booking.paymentDueAt)} at ${fmtNZTime(booking.paymentDueAt)}`
      : null,
    customer: {
      name: customerName,
      email: booking.guestEmail ?? driver.email ?? null,
      phone: booking.guestPhone ?? booking.customer?.phone ?? driver.phone ?? null,
      licenceNumber: driver.licenceNumber ?? booking.customer?.licenceNumber ?? null,
      licenceCountry: driver.licenceCountry ?? booking.customer?.licenceCountry ?? null,
      licenceExpiry: driver.licenceExpiry ?? booking.customer?.licenceExpiry ?? null,
    },
    vehicle: booking.vehicle
      ? {
          make: booking.vehicle.make,
          model: booking.vehicle.model,
          year: booking.vehicle.year,
          rego: booking.vehicle.rego,
          categoryName: booking.vehicle.category.name,
        }
      : {
          make: booking.category!.name,
          model: "(Vehicle allocated prior to pickup)",
          year: new Date().getFullYear(),
          rego: "TBA",
          categoryName: booking.category!.name,
        },
    pickup: {
      dateLabel: fmtNZ(booking.pickupDate),
      timeLabel: fmtNZTime(booking.pickupDate),
      locationName: booking.pickupLocation.name,
      address: booking.pickupLocation.address ?? null,
      phone: booking.pickupLocation.phone ?? null,
    },
    returnInfo: {
      dateLabel: fmtNZ(booking.returnDate),
      timeLabel: fmtNZTime(booking.returnDate),
      locationName: booking.returnLocation.name,
      address: booking.returnLocation.address ?? null,
      phone: booking.returnLocation.phone ?? null,
    },
    days: computeDays(booking.pickupDate, booking.returnDate),
    pricing: {
      baseAmount: booking.baseAmount,
      discountLabel: booking.appliedDiscountLabel ?? null,
      discountAmount: booking.appliedDiscountAmount,
      extrasAmount: booking.extrasAmount,
      insuranceAmount: booking.insuranceAmount,
      oneWayFee: booking.oneWayFee,
      outOfHoursFee: booking.outOfHoursFee,
      gstAmount: booking.gstAmount,
      totalAmount: booking.totalAmount,
      paidAmount: booking.paidAmount,
      paymentStatus: booking.paymentStatus,
    },
    extrasItems: booking.items.map((item) => ({
      name: item.extra.name,
      quantity: item.quantity,
      amount: item.totalPrice,
    })),
    business: {
      name: business.name || "Rentzi Limited NZ",
      gstNumber: business.gstNumber || null,
      email: business.email || "hello@rentzi.co.nz",
      phone: business.phone || "",
    },
  };

  const buffer = await renderToBuffer(<BookingDocument data={data} />);
  return { buffer, reference: booking.reference, status: booking.status };
}
