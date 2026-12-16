export const metadata = { title: "Privacy Policy" };

type PrivacySection = {
  number: string;
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  subsections?: { heading: string; bullets: string[] }[];
};

const PRIVACY_SECTIONS: PrivacySection[] = [
  {
    number: "1",
    title: "Introduction",
    paragraphs: [
      "RENTZI Limited (referred to in this Privacy Policy as \x22RENTZI\x22, \x22we\x22, \x22us\x22 or \x22our\x22) respects your privacy and is committed to protecting your personal information.",
      "We operate vehicle rental services throughout New Zealand, including vehicle bookings, collections, returns, vehicle deliveries and other related rental services.",
      "This Privacy Policy explains how we collect, hold, use, disclose and protect your personal information when you visit our website, make a booking, rent a vehicle, communicate with us or otherwise use our services.",
      "We handle personal information in accordance with the New Zealand Privacy Act 2020, including its Information Privacy Principles, and other applicable New Zealand laws.",
      "By using our website or services, you acknowledge that you have had the opportunity to read this Privacy Policy.",
    ],
  },
  {
    number: "2",
    title: "What Personal Information We Collect",
    paragraphs: [
      "Depending on the services you use and your interactions with us, we may collect the following categories of personal information.",
    ],
    subsections: [
      {
        heading: "2.1 Personal and Contact Information",
        bullets: [
          "Full name.",
          "Residential and postal address.",
          "Email address.",
          "Telephone and mobile numbers.",
          "Date of birth.",
          "Emergency contact details, where provided.",
        ],
      },
      {
        heading: "2.2 Driver and Identity Information",
        bullets: [
          "Driver licence details, including licence number, country of issue, licence class, expiry date and relevant restrictions.",
          "Copies or images of driver licences and other identification documents.",
          "Identity verification information and verification results.",
          "Information about additional or authorised drivers.",
          "Information relevant to determining your eligibility to rent a vehicle.",
        ],
      },
      {
        heading: "2.3 Booking and Rental Information",
        bullets: [
          "Booking references and reservation details.",
          "Vehicle selected and rental dates.",
          "Collection and return locations.",
          "Rental duration and vehicle usage information.",
          "Additional services and equipment requested.",
          "Rental agreements and acknowledgements.",
          "Communications and correspondence relating to your booking.",
        ],
      },
      {
        heading: "2.4 Payment and Financial Information",
        bullets: [
          "Payment transaction details.",
          "Billing address.",
          "Payment method and relevant card details processed through our payment providers.",
          "Rental charges, deposits, security bonds and refunds.",
          "Outstanding balances, additional charges and payment history.",
          "Information relating to payment disputes, chargebacks and collection of outstanding amounts.",
          "Payment card information may be processed and stored by our third-party payment providers. We do not intend to retain complete payment card details where these are securely handled by the relevant payment provider.",
        ],
      },
      {
        heading: "2.5 Vehicle, Damage and Usage Information",
        bullets: [
          "Vehicle registration and identification details.",
          "Odometer readings and kilometres travelled.",
          "Vehicle condition reports and inspection photographs.",
          "Accident, damage, breakdown and repair information.",
          "Fuel or battery charge information, where relevant.",
          "Vehicle location information through GPS or telematics systems, where fitted and enabled.",
          "Information relating to vehicle recovery, security and operational management.",
        ],
      },
      {
        heading: "2.6 Infringements and Other Incidents",
        bullets: [
          "Information about traffic infringements, parking notices, toll charges, accidents, damage claims and other incidents occurring during your rental.",
          "Information received from government authorities, enforcement agencies, insurers, repairers, toll operators and other relevant organisations.",
        ],
      },
      {
        heading: "2.7 Communications and Customer Service Information",
        bullets: [
          "Emails and telephone calls.",
          "Website enquiry forms.",
          "Text messages and other electronic communications.",
          "Social media messages.",
          "Complaints, feedback and reviews.",
          "Customer service and incident reports.",
          "Telephone calls may be recorded where we use call recording facilities and where appropriate notice is provided.",
        ],
      },
      {
        heading: "2.8 Website and Technical Information",
        bullets: [
          "IP address.",
          "Browser type and version.",
          "Device and operating system information.",
          "Website pages visited.",
          "Date and time of access.",
          "Referring website addresses.",
          "Website activity, cookies and analytics information.",
        ],
      },
    ],
  },
  {
    number: "3",
    title: "How We Collect Personal Information",
    paragraphs: [
      "We generally collect personal information directly from you when you:",
    ],
    bullets: [
      "Visit our website.",
      "Make a booking or rental enquiry.",
      "Complete a booking or rental agreement.",
      "Provide identification or driver licence documents.",
      "Collect or return a rental vehicle.",
      "Make a payment or provide a security deposit.",
      "Contact our team or submit feedback.",
      "Subscribe to marketing communications.",
    ],
    subsections: [
      {
        heading: "Indirect Collection and Privacy Act 2020 (IPP 3A)",
        bullets: [
          "We may also collect personal information from third-party booking platforms and travel agents, identity verification providers, payment processors and financial institutions, credit reporting agencies (where applicable and lawfully authorised), government departments and enforcement authorities, Police and other law enforcement agencies, insurers, repairers and roadside assistance providers, or other individuals involved in a booking or incident.",
          "Where we collect personal information indirectly, we will take reasonable steps to ensure that the relevant individual is informed of the collection in accordance with the Privacy Act 2020, including Information Privacy Principle 3A, unless an exception applies.",
          "Where another person provides personal information about you, we may use that information for the relevant rental, booking, payment, safety, compliance or other lawful purpose.",
        ],
      },
    ],
  },
  {
    number: "4",
    title: "Why We Collect and Use Your Personal Information",
    paragraphs: [
      "We collect and use personal information for purposes connected with operating our vehicle rental business, including:",
    ],
    subsections: [
      {
        heading: "4.1 Bookings and Rental Services",
        bullets: [
          "Processing and managing reservations.",
          "Confirming bookings and rental arrangements.",
          "Providing rental vehicles and related services.",
          "Arranging vehicle collections, deliveries and returns.",
          "Communicating booking changes and important information.",
          "Providing customer support.",
        ],
      },
      {
        heading: "4.2 Identity and Driver Eligibility",
        bullets: [
          "Verifying your identity.",
          "Checking driver licence details and validity.",
          "Assessing driver eligibility under our rental requirements.",
          "Verifying additional authorised drivers.",
          "Preventing identity fraud and unauthorised vehicle use.",
        ],
      },
      {
        heading: "4.3 Payments and Financial Administration",
        bullets: [
          "Processing rental payments.",
          "Managing security bonds and deposits.",
          "Processing refunds and additional charges.",
          "Managing payment disputes and chargebacks.",
          "Recovering unpaid rental charges or other amounts lawfully owing.",
          "Maintaining financial and transaction records.",
        ],
      },
      {
        heading: "4.4 Vehicle Safety and Fleet Management",
        bullets: [
          "Monitoring vehicle condition and usage.",
          "Managing vehicle maintenance and servicing.",
          "Responding to breakdowns and emergencies.",
          "Locating or recovering vehicles where necessary and lawful.",
          "Investigating accidents, damage, theft and suspected misuse.",
          "Managing insurance claims.",
        ],
      },
      {
        heading: "4.5 Legal and Regulatory Requirements",
        bullets: [
          "Processing traffic infringements, tolls and parking notices.",
          "Responding to lawful requests from government authorities.",
          "Meeting our legal, regulatory and record-keeping obligations.",
          "Protecting and enforcing our contractual and legal rights.",
          "Investigating suspected fraud or unlawful activity.",
        ],
      },
      {
        heading: "4.6 Customer Experience and Business Improvement",
        bullets: [
          "Responding to enquiries and complaints.",
          "Improving our website, booking systems and services.",
          "Understanding customer preferences.",
          "Conducting business analysis and service reviews.",
          "Conducting research and statistical analysis, including using aggregated or anonymised information where appropriate.",
        ],
      },
      {
        heading: "4.7 Marketing and Promotions",
        bullets: [
          "Where permitted by law and subject to any consent requirements, sending promotional emails and messages, special offers, service information, and survey or feedback invitations.",
          "You can opt out of marketing communications at any time using the unsubscribe facility or by contacting us. We will not use personal information for unrelated purposes unless authorised by you or permitted or required by law.",
        ],
      },
    ],
  },
  {
    number: "5",
    title: "When Providing Personal Information Is Necessary",
    paragraphs: [
      "Some personal information is necessary for us to provide vehicle rental services. For example, we may require your name, contact details, driver licence information, identity verification details and payment information before confirming or providing a rental.",
      "If you do not provide information that is reasonably required, we may be unable to process your booking, verify your eligibility or provide the requested services. Where information is optional, we will endeavour to make this clear.",
    ],
  },
  {
    number: "6",
    title: "Disclosure of Personal Information",
    paragraphs: [
      "We do not sell your personal information to third parties. However, we may disclose personal information where reasonably necessary for the purposes described in this Policy or where authorised or required by law, including to:",
    ],
    subsections: [
      {
        heading: "6.1–6.8 Authorised Recipients",
        bullets: [
          "Booking and distribution partners (third-party booking websites, travel agents, reservation platforms).",
          "Payment providers and financial institutions (banks, payment gateways, merchant service providers, card schemes).",
          "Identity verification and fraud prevention providers.",
          "Insurance and vehicle service providers (insurers, brokers, repairers, mechanics, towing, roadside assistance, vehicle recovery operators).",
          "Government and enforcement authorities (Police, government departments, local/transport authorities, infringement processing agencies).",
          "Professional advisers and business service providers (accountants, lawyers, auditors, consultants, debt collection agencies).",
          "Technology and website providers (hosting, cloud storage, software suppliers, CRM, IT support, analytics).",
          "Related businesses or prospective purchasers/investors/business partners in connection with a genuine business restructure, merger, acquisition or asset sale, subject to applicable privacy requirements.",
        ],
      },
    ],
  },
  {
    number: "7",
    title: "Overseas Storage and Disclosure",
    paragraphs: [
      "Some of our service providers may store or process personal information outside New Zealand, including in countries such as Australia, the United States or other jurisdictions.",
      "Where personal information is disclosed to an overseas organisation, we will take reasonable steps to ensure that the disclosure complies with Information Privacy Principle 12 of the Privacy Act 2020, including comparable privacy safeguards, contractual protections, or informed authorisation where legally required.",
    ],
  },
  {
    number: "8",
    title: "Cookies and Website Tracking Technologies",
    paragraphs: [
      "Our website may use cookies and similar technologies (small text files stored on your device) across Essential, Performance and Analytics, Functional, and Advertising and Marketing categories.",
      "You can manage or disable cookies through your browser settings, though disabling certain cookies may affect website functionality or booking completion. Where required by law, we will obtain consent before using non-essential cookies or tracking technologies.",
    ],
  },
  {
    number: "9",
    title: "GPS Tracking and Vehicle Telematics",
    paragraphs: [
      "Some RENTZI vehicles may be fitted with GPS tracking or telematics technology that collects location, distance travelled, movement/usage, vehicle status or operational information for security, vehicle recovery, maintenance, safety, fleet management and investigating suspected misuse or breaches.",
      "We handle this information in accordance with applicable privacy laws and our rental agreement, and will not use it for unrelated purposes unless authorised by you or permitted by law.",
    ],
  },
  {
    number: "10",
    title: "Protecting Your Personal Information",
    paragraphs: [
      "We take reasonable steps to protect personal information against loss, unauthorised access, modification, disclosure, misuse or other improper handling through access controls, password protection, secure systems/providers, technical and organisational safeguards, confidentiality obligations and third-party access management.",
      "While no method of electronic transmission or storage is completely secure, if a privacy breach occurs we will respond in accordance with the Privacy Act 2020, including notifying affected individuals and the Office of the Privacy Commissioner where required.",
    ],
  },
  {
    number: "11",
    title: "How Long We Keep Personal Information",
    paragraphs: [
      "We retain personal information only for as long as reasonably necessary for the purposes collected or as required/permitted by law—covering booking/rental records, financial/tax records, driver/identity verification, infringements/tolls, accidents/damage/insurance claims, complaints/disputes and fraud prevention.",
      "When no longer required for a lawful purpose, we will take reasonable steps to securely destroy or permanently anonymise it.",
    ],
  },
  {
    number: "12",
    title: "Accessing and Correcting Your Personal Information",
    paragraphs: [
      "Under the Privacy Act 2020, you have the right to request access to personal information we hold about you and to request correction of information that is inaccurate, incomplete or misleading.",
      "We may ask for reasonable evidence of identity before processing your request and will respond within statutory timeframes. If a requested correction is not made, we will explain the reasons where required and attach a statement of the requested correction where appropriate.",
    ],
  },
  {
    number: "13",
    title: "Withdrawing Consent and Marketing Preferences",
    paragraphs: [
      "Where we rely on consent, you may withdraw it by contacting us, and you may unsubscribe from marketing emails at any time via the unsubscribe link or by contacting us.",
      "Withdrawing consent or requesting deletion does not immediately erase information where retention is required or permitted by law, to administer rentals, process outstanding charges, resolve disputes, investigate incidents or protect legal rights.",
    ],
  },
  {
    number: "14",
    title: "Personal Information Relating to Other Individuals",
    paragraphs: [
      "If you provide personal information about another person (such as an additional driver or emergency contact), ensure you are authorised to provide it and take reasonable steps to make them aware of this Privacy Policy.",
    ],
  },
  {
    number: "15",
    title: "Third-Party Websites and Services",
    paragraphs: [
      "Our website or communications may link to third-party websites, booking platforms or services that have their own privacy policies and terms. We are not responsible for their privacy practices, content or security.",
    ],
  },
  {
    number: "16",
    title: "Children\x27s Privacy",
    paragraphs: [
      "Our vehicle rental services are intended for individuals who meet driver eligibility requirements. We do not knowingly collect personal information from children for marketing purposes, and any minor information provided is handled in accordance with applicable privacy laws.",
    ],
  },
  {
    number: "17",
    title: "Changes to This Privacy Policy",
    paragraphs: [
      "We may update this Privacy Policy from time to time to reflect operational, service, technology or legal changes. Updated versions are published on our website with a revised Last Updated date.",
    ],
  },
  {
    number: "18",
    title: "Contact Us",
    paragraphs: [
      "If you have questions about this Privacy Policy, wish to make a privacy enquiry, or would like to request access to or correction of your personal information, please contact us:",
      "RENTZI Limited | Trading as: RENTZI | Business address: 52-54 Avalon Drive, Hamilton, New Zealand 3200 | Email: hello@rentzi.co.nz | Website: https://www.rentzi.co.nz",
      "If you are not satisfied with how we have handled your personal information, you may also contact the Office of the Privacy Commissioner at https://www.privacy.org.nz/.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 md:px-8">
      <p className="eyebrow">RENTZI LIMITED</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-ink md:text-4xl">
        Privacy Policy
      </h1>
      <p className="mt-3 text-sm text-stone">
        Last Updated: 16 December 2026 &middot; Aligned with the New Zealand Privacy Act 2020.
      </p>

      <div className="mt-8 space-y-6">
        {PRIVACY_SECTIONS.map((sec) => (
          <section
            key={sec.number}
            className="rounded-sm border border-fog bg-white p-6"
          >
            <h2 className="font-display text-lg font-semibold text-ink">
              {sec.number}. {sec.title}
            </h2>
            {sec.paragraphs && (
              <div className="mt-3 space-y-2 text-sm leading-relaxed text-stone">
                {sec.paragraphs.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            )}
            {sec.bullets && (
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-stone">
                {sec.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
            {sec.subsections && (
              <div className="mt-4 space-y-4">
                {sec.subsections.map((sub) => (
                  <div key={sub.heading}>
                    <h3 className="text-sm font-semibold text-ink">{sub.heading}</h3>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-relaxed text-stone">
                      {sub.bullets.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
