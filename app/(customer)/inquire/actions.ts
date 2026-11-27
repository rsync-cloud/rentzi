"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { inquirySchema } from "@/lib/validations/inquiry";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { nzDateTimeToUtc } from "@/lib/nz-time";
import { getOwnerEmail } from "@/lib/settings";

export type InquiryState = { ok: false; error: string } | null;

export async function submitInquiry(
  _prev: InquiryState,
  formData: FormData,
): Promise<InquiryState> {
  const h = await headers();
  const ip = await getClientIp(h);

  // Rate limit: 5 inquiries per IP per hour
  const limit = await checkRateLimit(`inquiry:${ip}`, 5, 3_600_000);
  if (!limit.ok) {
    return {
      ok: false,
      error: "Too many inquiries from your network. Please try again later, or call us directly.",
    };
  }

  const raw = {
    fullName: String(formData.get("fullName") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    email: String(formData.get("email") ?? ""),
    pickupDate: String(formData.get("pickupDate") ?? ""),
    returnDate: String(formData.get("returnDate") ?? ""),
    location: String(formData.get("location") ?? ""),
    vehicleNeed: String(formData.get("vehicleNeed") ?? ""),
    message: String(formData.get("message") ?? ""),
    source: String(formData.get("source") ?? ""),
    honeypot: String(formData.get("honeypot") ?? ""),
  };

  // Honeypot - silent success
  if (raw.honeypot) {
    redirect(`/inquire/thank-you?phone=${encodeURIComponent(raw.phone)}`);
  }

  const parsed = inquirySchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => i.message).join(". ") };
  }
  const d = parsed.data;

  const pickupAt = nzDateTimeToUtc(d.pickupDate, "09:00");
  const returnAt = nzDateTimeToUtc(d.returnDate, "09:00");

  if (pickupAt < new Date(Date.now() - 86_400_000)) {
    return { ok: false, error: "Pickup date can't be in the past." };
  }

  const isOverbook = d.source === "overbook";
  const lead = await prisma.lead.create({
    data: {
      fullName: d.fullName,
      phone: d.phone,
      email: d.email || null,
      pickupDate: pickupAt,
      returnDate: returnAt,
      location: d.location,
      vehicleNeed: d.vehicleNeed,
      message: d.message || null,
      status: "New",
      source: isOverbook ? "Overbook" : "Inquiry",
      notes: isOverbook
        ? "Submitted via /inquire form (overbook request - customer wants a specific booked vehicle)"
        : "Submitted via /inquire form",
    },
  });

  // In-app notifications for staff
  const staff = await prisma.profile.findMany({
    where: { role: { in: ["super_admin", "manager", "staff"] } },
    select: { id: true },
  });
  if (staff.length > 0) {
    await prisma.notification.createMany({
      data: staff.map((s) => ({
        userId: s.id,
        type: isOverbook ? "overbook_request" : "new_inquiry",
        title: isOverbook ? `Overbook request - ${d.fullName}` : `New inquiry - ${d.fullName}`,
        body: `${d.vehicleNeed} · ${d.location} · ${d.phone}`,
        link: `/admin/inquiries`,
      })),
    });
  }

  // Emails - auto-reply + staff notification
  try {
    if (d.email) {
      const { sendInquiryAutoReply } = await import("@/lib/email/send-inquiry-autoreply");
      await sendInquiryAutoReply({
        fullName: d.fullName,
        email: d.email,
        phone: d.phone,
        vehicleNeed: d.vehicleNeed,
        pickupDateLabel: new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "medium" }).format(pickupAt),
        returnDateLabel: new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "medium" }).format(returnAt),
        location: d.location,
      });
    }
  } catch (e) {
    console.error("[inquiry] autoreply failed:", e);
  }

  try {
    const ownerEmail = await getOwnerEmail();
    if (ownerEmail) {
      const { sendInquiryStaffNotification } = await import("@/lib/email/send-inquiry-staff");
      await sendInquiryStaffNotification({
        ownerEmail,
        fullName: d.fullName,
        phone: d.phone,
        email: d.email || null,
        vehicleNeed: d.vehicleNeed,
        pickupDateLabel: new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "medium" }).format(pickupAt),
        returnDateLabel: new Intl.DateTimeFormat("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "medium" }).format(returnAt),
        location: d.location,
        message: d.message || null,
        leadId: lead.id,
      });
    }
  } catch (e) {
    console.error("[inquiry] staff notification failed:", e);
  }

  redirect(`/inquire/thank-you?phone=${encodeURIComponent(d.phone)}`);
}
