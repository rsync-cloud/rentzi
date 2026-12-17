export const dynamic = "force-dynamic";
import { Header } from "@/components/customer/header";
import { Footer } from "@/components/customer/footer";
import { FormValidationEnhancer } from "@/components/customer/form-validation-enhancer";
import { CustomerIdleGuard } from "@/components/customer/customer-idle-guard";
import { CookieBanner } from "@/components/customer/cookie-banner";

export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="customer-neu flex min-h-dvh flex-col bg-[#ECEEF3] text-[#0B3048] dark:bg-[#091E2D] dark:text-[#F2F0EA]">
      <CustomerIdleGuard />
      <Header />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer />
      <FormValidationEnhancer />
      <CookieBanner />
    </div>
  );
}
