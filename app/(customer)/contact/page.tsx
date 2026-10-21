export const metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <article className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-16">
      <p className="eyebrow">CONTACT</p>
      <h1 className="mt-3 text-ink">Get in touch.</h1>
      <p className="mt-3 max-w-xl text-stone">
        For the fastest reply, call us. For non-urgent questions, email or use the
        form below.
      </p>

      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <div className="space-y-6">
          <div>
            <p className="eyebrow">AUCKLAND</p>
            <p className="mt-2 text-sm text-stone">12 Stanley Street, Parnell</p>
            <p className="text-sm text-stone">09 555 0100</p>
          </div>
          <div>
            <p className="eyebrow">HAMILTON</p>
            <p className="mt-2 text-sm text-stone">88 Victoria Street, Central</p>
            <p className="text-sm text-stone">07 555 0200</p>
          </div>
          <div>
            <p className="eyebrow">EMAIL</p>
            <p className="mt-2 text-sm text-stone">hello@ferndrive.co.nz</p>
          </div>
        </div>

        <form className="space-y-4 rounded-sm border border-fog bg-white p-6">
          <div>
            <label className="mb-1 block text-xs font-medium text-stone">Name</label>
            <input className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone">Email</label>
            <input type="email" className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-stone">Message</label>
            <textarea rows={4} className="w-full rounded-sm border border-fog bg-bone px-3 py-2 text-sm" />
          </div>
          <button
            type="button"
            disabled
            className="w-full rounded-sm bg-rust px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
          >
            Send message
          </button>
          <p className="text-center text-xs text-stone">
            Contact form ships in Phase 9. Use email for now.
          </p>
        </form>
      </div>
    </article>
  );
}
