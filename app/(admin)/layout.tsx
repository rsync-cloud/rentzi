// Thin passthrough - real chrome lives in (shell)/layout.tsx
// so /admin/login renders bare without a sidebar.
export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
