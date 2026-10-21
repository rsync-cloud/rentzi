export function FieldHint({ text }: { text: string }) {
  return (
    <span
      tabIndex={0}
      role="img"
      aria-label={text}
      title={text}
      className="ml-1 inline-flex h-3.5 w-3.5 cursor-help items-center justify-center rounded-full border border-stone/40 align-middle text-[9px] font-semibold text-stone hover:border-stone hover:text-ink focus:border-rust focus:text-rust focus:outline-none"
    >
      ?
    </span>
  );
}
