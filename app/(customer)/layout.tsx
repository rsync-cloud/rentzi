import { Header } from "@/components/customer/header";
import { Footer } from "@/components/customer/footer";
import { FormValidationEnhancer } from "@/components/customer/form-validation-enhancer";
import { CustomerIdleGuard } from "@/components/customer/customer-idle-guard";

export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <CustomerIdleGuard />
      <Header />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer />
      <FormValidationEnhancer />
    </div>
  );
}
