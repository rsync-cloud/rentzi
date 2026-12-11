"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { contactSchema } from "@/lib/validations/contact";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getOwnerEmail } from "@/lib/settings";

export type ContactState = { ok: false; error: string } | null;

export async function submitContact(
  _prev: ContactState,
  formData: FormData,
): Promise<ContactState> {
  const h = await headers();
  const ip = await getClientIp(h);

  const limit = await checkRateLimit(`contact:${ip}`, 5, 3_600_000);
  if (!limit.ok) {
    return {
      ok: false,
      error: "Too many messages from your network. Please try again later, or call us directly.",
    };
  }

  const raw = {
    fullName: String(formData.get("fullName") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    email: String(formData.get("email") ?? ""),
    message: String(formData.get("message") ?? ""),
    honeypot: String(formData.get("honeypot") ?? ""),
  };

  if (raw.honeypot) {
    redirect("/contact/thank-you");
  }

  const parsed = contactSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues.map((i) => i.message).join(". "),
    };
  }
  const d = parsed.data;

  const lead = await prisma.lead.create({
    data: {
      fullName: d.fullName,
      phone: d.phone,
      email: d.email || null,
      pickupDate: null,
      returnDate: null,
      location: "Contact form",
      vehicleNeed: "General enquiry",
      message: d.message,
      status: "New",
      source: "Contact",
      notes: "Submitted via /contact form",
    },
  });

  const staff = await prisma.profile.findMany({
    where: { role: { in: ["super_admin", "manager", "staff"] } },
    select: { id: true },
  });
  if (staff.length > 0) {
    await prisma.notification.createMany({
      data: staff.map((s) => ({
        userId: s.id,
        type: "contact_message",
        title: `Contact message - ${d.fullName}`,
        body: d.message.slice(0, 120),
        link: `/admin/notifications`,
      })),
    });
  }

  try {
    if (d.email) {
      const { sendContactAutoReply } = await import("@/lib/email/send-contact-autoreply");
      await sendContactAutoReply({
        fullName: d.fullName,
        email: d.email,
      });
    }
  } catch (e) {
    console.error("[contact] autoreply failed:", e);
  }

  try {
    const ownerEmail = await getOwnerEmail();
    if (ownerEmail) {
      const { sendContactStaff } = await import("@/lib/email/send-contact-staff");
      await sendContactStaff({
        ownerEmail,
        fullName: d.fullName,
        phone: d.phone,
        email: d.email || null,
        message: d.message,
        leadId: lead.id,
      });
    }
  } catch (e) {
    console.error("[contact] staff notification failed:", e);
  }

  redirect("/contact/thank-you");
}
