import { prisma } from "@/lib/prisma";

type DayHours = [string, string]; // ["07:00", "21:00"]
type HoursMap = Record<"mon"|"tue"|"wed"|"thu"|"fri"|"sat"|"sun", DayHours>;
type BusinessHours = Record<string, HoursMap>; // by location name

const DAY_KEYS = ["sun","mon","tue","wed","thu","fri","sat"] as const;

function nzDayKey(d: Date): typeof DAY_KEYS[number] {
  const wd = new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    weekday: "short",
  }).format(d).toLowerCase();
  return (wd.slice(0,3) as typeof DAY_KEYS[number]);
}

function nzTimeHM(d: Date): string {
  return new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export async function getBusinessHours(): Promise<BusinessHours> {
  const setting = await prisma.setting.findUnique({ where: { key: "businessHours" } });
  return (setting?.valueJson as unknown as BusinessHours) ?? {};
}

export async function getOutOfHoursFeeCents(): Promise<number> {
  const setting = await prisma.setting.findUnique({ where: { key: "outOfHoursFee" } });
  const v = setting?.valueJson as { amountCents?: number } | null;
  return v?.amountCents ?? 5000;
}

export function isOutOfHours(at: Date, locationHours: HoursMap | undefined): boolean {
  if (!locationHours) return false;
  const day = nzDayKey(at);
  const range = locationHours[day];
  if (!range) return true; // closed that day
  const t = nzTimeHM(at);
  return t < range[0] || t >= range[1];
}

export async function computeOutOfHoursFee(args: {
  pickupAt: Date;
  returnAt: Date;
  pickupLocationName: string;
  returnLocationName: string;
}): Promise<{ pickupOoh: boolean; returnOoh: boolean; feeCents: number }> {
  const [hours, feePerEvent] = await Promise.all([
    getBusinessHours(),
    getOutOfHoursFeeCents(),
  ]);
  const pickupOoh = isOutOfHours(args.pickupAt, hours[args.pickupLocationName]);
  const returnOoh = isOutOfHours(args.returnAt, hours[args.returnLocationName]);
  const events = (pickupOoh ? 1 : 0) + (returnOoh ? 1 : 0);
  return { pickupOoh, returnOoh, feeCents: events * feePerEvent };
}
