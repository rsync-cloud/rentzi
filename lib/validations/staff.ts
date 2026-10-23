import { z } from "zod";

export const ROLES = ["staff", "manager", "super_admin", "read_only"] as const;
export type Role = (typeof ROLES)[number];

export const inviteStaffSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid email required"),
  firstName: z.string().trim().min(1, "First name required").max(50),
  lastName: z.string().trim().min(1, "Last name required").max(50),
  role: z.enum(ROLES),
});

export type InviteStaffInput = z.infer<typeof inviteStaffSchema>;

export const changeRoleSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(ROLES),
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().optional(),
    newPassword: z.string().min(12, "Password must be at least 12 characters"),
    confirmPassword: z.string().min(1, "Please confirm new password"),
    isFirst: z.boolean(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "New passwords don't match",
    path: ["confirmPassword"],
  })
  .refine(
    (d) => d.isFirst || (d.currentPassword !== undefined && d.currentPassword.length > 0),
    {
      message: "Current password required",
      path: ["currentPassword"],
    },
  );

export type PasswordChangeInput = z.infer<typeof passwordChangeSchema>;
