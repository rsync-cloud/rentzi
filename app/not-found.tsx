import { Header } from "@/components/customer/header";
import { Footer } from "@/components/customer/footer";
import { FormValidationEnhancer } from "@/components/customer/form-validation-enhancer";
import { CustomerIdleGuard } from "@/components/customer/customer-idle-guard";
import { NotFoundContent } from "@/components/customer/not-found-content";

export const metadata = { title: "Page Not Found" };

export default function GlobalNotFound() {
  return (
    <div className="customer-neu flex min-h-dvh flex-col bg-[#ECEEF3] text-[#0B3048] dark:bg-[#091E2D] dark:text-[#F2F0EA]">
      <CustomerIdleGuard />
      <Header />
      <main id="main-content" className="flex-1">
        <NotFoundContent />
      </main>
      <Footer />
      <FormValidationEnhancer />
    </div>
  );
}
