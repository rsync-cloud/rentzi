import { Underline } from "@/components/brand/underline";

export function SectionHeading({
  eyebrow,
  title,
  underline = false,
  align = "left",
}: {
  eyebrow?: string;
  title: React.ReactNode;
  underline?: boolean;
  align?: "left" | "center";
}) {
  return (
    <div className={align === "center" ? "text-center" : ""}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 className="relative mt-3 max-w-2xl text-ink">
        {title}
        {underline && <Underline className="absolute -bottom-3 left-0 h-3 w-32 text-rust" />}
      </h2>
    </div>
  );
}
