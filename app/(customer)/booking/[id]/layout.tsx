export const dynamic = "force-dynamic";
import { LeaveGuard } from "@/components/booking/leave-guard";

export default function BookingDetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <LeaveGuard />
      {children}
    </>
  );
}
