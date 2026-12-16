export const metadata = { title: "Terms & conditions" };

type ClauseSection = {
  number: string;
  title: string;
  intro?: string;
  items: string[];
  bullets?: string[];
};

const SECTIONS: ClauseSection[] = [
  {
    number: "1",
    title: "Scope of services and nationwide operations",
    items: [
      "1.1 RENTZI provides vehicle rental services throughout New Zealand, subject to vehicle availability and the locations and services offered at the time of booking.",
      "1.2 Rentals may be arranged through RENTZI\x27s website, directly with RENTZI, or through an approved travel agent, booking platform or other third-party booking provider.",
      "1.3 Vehicles may be collected from or returned to RENTZI branches, airports, depots or other locations agreed in writing.",
      "1.4 Your booking confirmation will identify the agreed collection location, return location, rental period and any delivery, collection or one-way rental charges.",
      "1.5 One-way rentals, airport collections, vehicle deliveries, after-hours services and vehicle collection services are subject to availability and may attract additional charges. Any applicable charges will be disclosed before the booking is confirmed.",
      "1.6 RENTZI does not guarantee that every vehicle category or service will be available at every location.",
    ],
  },
  {
    number: "2",
    title: "Booking and confirmation",
    items: [
      "2.1 A booking request is not confirmed until RENTZI or the applicable booking provider issues a booking confirmation.",
      "2.2 You must provide accurate and complete information when making a booking, including your name, contact details, intended rental dates, collection and return locations, and driver information.",
      "2.3 RENTZI may request additional information or documents to verify your identity, driving eligibility, payment method or booking details.",
      "2.4 The person making the booking must ensure that all intended drivers are disclosed and approved before the vehicle is released.",
      "2.5 A booking is for the vehicle category or class selected, not necessarily a specific make, model, colour or registration number, unless a particular vehicle has been expressly confirmed in writing.",
      "2.6 If the booked vehicle is unavailable, RENTZI may offer a comparable vehicle or an alternative arrangement. Any material price difference or change to the booking will be explained before acceptance.",
      "2.7 RENTZI reserves the right to decline or cancel a booking where there are reasonable grounds relating to driver eligibility, payment, identity verification, vehicle availability, safety or suspected misuse.",
    ],
  },
  {
    number: "3",
    title: "Hirer and driver eligibility",
    items: [
      "3.1 The Hirer must provide a current and valid driver licence appropriate for the vehicle being rented.",
      "3.2 RENTZI must inspect and verify the driving licences of the Hirer and all proposed drivers before allowing them to drive.",
      "3.3 All authorised drivers must be recorded in the individual rental agreement.",
      "3.4 The minimum driver age, licence-holding period, acceptable licence types and any young-driver conditions will be stated in the applicable booking conditions and rental agreement.",
      "3.5 New Zealand driver licences and overseas driver licences may be accepted, subject to applicable New Zealand driving laws, licence validity, translation or international driving permit requirements, RENTZI\x27s insurance conditions and RENTZI\x27s approval.",
      "3.6 A restricted or provisional licence will only be accepted where RENTZI has expressly approved it in writing and the driver is legally permitted to operate the vehicle.",
      "3.7 The Hirer must immediately notify RENTZI if any driver becomes disqualified, suspended or otherwise ineligible to drive during the rental period.",
      "3.8 RENTZI may refuse to release a vehicle if the Hirer or any proposed driver does not meet the applicable requirements.",
    ],
  },
  {
    number: "4",
    title: "Rental charges and payment",
    items: [
      "4.1 The rental charges will be shown in your booking confirmation and individual rental agreement.",
      "4.2 Charges may include:",
    ],
    bullets: [
      "The agreed vehicle rental rate.",
      "Optional insurance or protection products.",
      "Additional driver charges, where applicable.",
      "Delivery, collection or one-way rental fees.",
      "Airport or after-hours service charges, where applicable.",
      "Child seats, GPS or other optional extras.",
      "Fuel or electric vehicle charging costs.",
      "Cleaning or specialist cleaning charges, where applicable.",
      "Late return or rental extension charges.",
      "Tolls, infringement fees and parking charges.",
      "Recovery, towing or other reasonable costs arising from a breach of the rental agreement.",
    ],
  },
  {
    number: "4b",
    title: "Payment terms and billing",
    items: [
      "4.3 The applicable rate will be identified as hourly, daily, weekly or monthly, as relevant.",
      "4.4 All mandatory charges and applicable taxes will be disclosed before the booking is confirmed.",
      "4.5 Payment must be made using a payment method accepted by RENTZI.",
      "4.6 RENTZI may require payment of the rental charges before or at vehicle collection, depending on the booking terms.",
      "4.7 Where a booking is made through a third-party booking platform, the payment and refund arrangements may also be subject to that platform\x27s terms.",
      "4.8 You are responsible for any additional charges properly payable under the rental agreement, subject to applicable law.",
    ],
  },
  {
    number: "5",
    title: "Security bond and payment card arrangements",
    items: [
      "5.1 RENTZI may require a security bond or other security arrangement before releasing the vehicle.",
      "5.2 The bond amount and payment method will be disclosed in the booking confirmation and individual rental agreement.",
      "5.3 Depending on the payment provider and the payment method accepted, the bond may be collected as a payment, held through an available pre-authorisation facility or secured by another agreed method.",
      "5.4 A pre-authorisation is a temporary hold on available funds and is not the same as a completed payment. Whether a pre-authorisation can be obtained depends on the card issuer, acquiring bank, payment provider and applicable card scheme rules.",
      "5.5 RENTZI will not represent a payment as a pre-authorisation if it has actually been processed as a completed transaction.",
      "5.6 Where a bond is collected as a payment, RENTZI will account for the bond separately from the rental charges and refund the balance due after the rental has been closed and any properly payable amounts have been assessed.",
      "5.7 Where a pre-authorisation is used, RENTZI will request release of the unused amount when appropriate. The time taken for funds to become available again may depend on the card issuer or bank.",
      "5.8 RENTZI may apply a bond towards amounts properly payable under the rental agreement, including unpaid rental charges, damage liability, missing equipment, fuel or charging costs, tolls, infringement-related amounts and other disclosed charges.",
      "5.9 If the amount properly payable exceeds the bond, the Hirer remains responsible for the outstanding balance, subject to the applicable protection arrangements and legal rights.",
      "5.10 RENTZI will provide an explanation of any deductions or additional charges and supporting information where reasonably available.",
    ],
  },
  {
    number: "6",
    title: "Vehicle collection and inspection",
    items: [
      "6.1 The vehicle will be made available at the agreed collection location and time, subject to the booking confirmation.",
      "6.2 Before taking possession, the Hirer must:",
    ],
    bullets: [
      "Provide identification and the required driver licence.",
      "Confirm the identity of all authorised drivers.",
      "Complete the rental agreement.",
      "Confirm the selected insurance or protection arrangement.",
      "Pay the applicable rental charges and bond.",
      "Review and acknowledge the vehicle inspection report.",
    ],
  },
  {
    number: "6b",
    title: "Condition records and in-vehicle documents",
    items: [
      "6.3 RENTZI and the Hirer should record the vehicle\x27s condition at collection, including any existing scratches, dents, damage, interior condition, tyre condition, fuel level or battery charge.",
      "6.4 Photographs, videos and digital inspection records may be used to document the vehicle\x27s condition.",
      "6.5 The Hirer should raise any concerns about existing damage or the vehicle\x27s condition before leaving the collection location.",
      "6.6 By accepting the vehicle, the Hirer acknowledges receipt of the vehicle and the recorded inspection information, without affecting any rights under New Zealand law.",
      "6.7 The Hirer must ensure that the rental agreement or an accessible copy remains available in the vehicle during the rental period.",
    ],
  },
  {
    number: "7",
    title: "Hirer\x27s responsibilities",
    intro: "During the rental period, the Hirer must:",
    items: [
      "7.1 Take reasonable care of the vehicle and keep it secure.",
      "7.2 Drive the vehicle responsibly and comply with all applicable New Zealand laws, road rules and local bylaws.",
      "7.3 Ensure that the vehicle is driven only by authorised drivers listed in the rental agreement.",
      "7.4 Ensure that the vehicle is not overloaded and that passenger and luggage limits are observed.",
      "7.5 Use appropriate fuel and maintain reasonable fuel, coolant, oil and tyre pressure levels.",
      "7.6 Monitor dashboard warning lights and respond appropriately to any warning or fault.",
      "7.7 Stop driving when it would be unsafe to continue and contact RENTZI if a warning light, mechanical issue or safety concern arises.",
      "7.8 Keep the vehicle locked and take reasonable steps to prevent theft or damage.",
      "7.9 Not leave keys or security devices inside or attached to an unattended vehicle.",
      "7.10 Notify RENTZI promptly of any damage, accident, mechanical problem, theft or other incident involving the vehicle.",
      "7.11 Not make repairs, modifications or alterations without RENTZI\x27s prior approval, except where immediate action is reasonably necessary for safety.",
      "7.12 Return the vehicle with all keys, accessories, documents and equipment supplied at collection.",
    ],
  },
  {
    number: "8",
    title: "Prohibited use",
    intro: "The Hirer must not:",
    items: [
      "8.1 Sublet, lend, hire out or otherwise allow another person to take possession of the vehicle without RENTZI\x27s written approval.",
      "8.2 Use or allow the vehicle to be used for carrying passengers for hire or reward, including rideshare or taxi services, unless RENTZI has expressly approved the use and the required licensing and insurance arrangements are in place.",
      "8.3 Use the vehicle for racing, speed testing, rallies, competitions or other motorsport activities.",
      "8.4 Use the vehicle for unlawful purposes or in connection with any criminal activity.",
      "8.5 Drive while under the influence of alcohol, drugs or any substance that affects driving ability.",
      "8.6 Drive recklessly, dangerously or in a manner that may damage the vehicle.",
      "8.7 Use the vehicle to tow another vehicle, trailer or object unless RENTZI has expressly approved this in writing.",
      "8.8 Carry more passengers or goods than the vehicle is approved to carry.",
      "8.9 Drive the vehicle on beaches, through rivers, flooded roads, unsealed tracks or off-road terrain where doing so is unsafe or not permitted by the vehicle\x27s design or RENTZI\x27s written approval.",
      "8.10 Use the vehicle in breach of the Land Transport Act 1998, the Land Transport (Road User) Rule 2004 or any other applicable law, regulation or bylaw.",
      "8.11 Operate the vehicle or permit it to be operated in circumstances constituting an offence under sections 56, 57, 57AA, 57A or 58 of the Land Transport Act 1998.",
      "8.12 Use the vehicle in a way that breaches the insurance or protection conditions disclosed in the rental agreement.",
    ],
  },
  {
    number: "9",
    title: "Insurance and protection options",
    items: [
      "9.1 RENTZI will offer vehicle insurance or protection arrangements to the Hirer before entering into the rental agreement, in accordance with applicable New Zealand requirements.",
      "9.2 The Hirer may choose RENTZI\x27s offered cover or provide alternative insurance cover, provided the alternative cover is comparable and approved by RENTZI.",
      "9.3 If the Hirer declines RENTZI\x27s offered cover, the Hirer must provide evidence of alternative insurance that is acceptable and comparable to the cover offered by RENTZI.",
      "9.4 RENTZI may decline the rental if the alternative insurance is not comparable or does not meet the applicable requirements.",
      "9.5 The applicable insurance or protection option, premium, excess, exclusions and liability limits must be stated in the individual rental agreement.",
      "9.6 Any reduction in the Hirer\x27s liability under an optional protection product applies only in accordance with the terms and conditions of that product.",
      "9.7 Protection products may not cover every type of loss or damage. Exclusions may include, where applicable and disclosed:",
    ],
    bullets: [
      "Damage caused by an unauthorised driver.",
      "Driving under the influence of alcohol or drugs.",
      "Deliberate, reckless or unlawful conduct.",
      "Damage arising from prohibited vehicle use.",
      "Damage to the vehicle\x27s underbody, roof, tyres, wheels, windscreen or interior where excluded by the selected protection option.",
      "Loss of keys or vehicle accessories.",
      "Damage caused by incorrect fuel or charging practices.",
      "Damage arising from failure to take reasonable care of the vehicle.",
      "Breach of the rental agreement or insurance conditions.",
    ],
  },
  {
    number: "9b",
    title: "Protection limits and claims cooperation",
    items: [
      "9.8 The exact exclusions and their effect must be set out in the protection information provided to the Hirer. No exclusion will remove a right or remedy that cannot lawfully be excluded.",
      "9.9 The Hirer must cooperate with RENTZI and its insurer in relation to any claim, investigation or recovery process.",
    ],
  },
  {
    number: "10",
    title: "Accidents, damage and theft",
    items: [
      "10.1 If the vehicle is involved in an accident, the Hirer must:",
    ],
    bullets: [
      "Stop and ensure the safety of all persons involved.",
      "Contact emergency services where necessary.",
      "Notify the Police where required by law.",
      "Obtain the names, addresses, contact details and vehicle registration details of other parties involved.",
      "Obtain details of any witnesses.",
      "Take photographs of the scene and damage where safe to do so.",
      "Notify RENTZI as soon as reasonably practicable.",
      "Complete any accident or incident report requested by RENTZI.",
    ],
  },
  {
    number: "10b",
    title: "Liability, theft and damage resolution",
    items: [
      "10.2 The Hirer must not admit liability, agree to a settlement or make any payment to another party on behalf of RENTZI without RENTZI\x27s written approval.",
      "10.3 If the vehicle is stolen, the Hirer must notify the Police and RENTZI immediately and provide the relevant Police reference number.",
      "10.4 The Hirer must not abandon the vehicle or arrange repairs without RENTZI\x27s approval, except where necessary to protect people from immediate harm.",
      "10.5 The Hirer may be responsible for loss or damage occurring during the rental period to the extent provided by the applicable insurance, protection and rental agreement terms.",
      "10.6 RENTZI will assess damage claims reasonably and provide supporting information, such as inspection photographs, repair estimates, invoices or other relevant evidence where available.",
      "10.7 The Hirer may dispute a damage claim or provide evidence that the damage was pre-existing, caused by another party or otherwise not the Hirer\x27s responsibility.",
    ],
  },
  {
    number: "11",
    title: "Breakdown and mechanical problems",
    items: [
      "11.1 If the vehicle develops a mechanical fault, warning light or safety issue, the Hirer must stop driving where it is unsafe to continue and contact RENTZI.",
      "11.2 The Hirer must not arrange repairs or replacement parts without RENTZI\x27s approval, unless immediate action is reasonably necessary to prevent injury or further damage.",
      "11.3 RENTZI will provide reasonable assistance and advise the Hirer on the next steps.",
      "11.4 Depending on the circumstances, RENTZI may arrange roadside assistance, repairs, a replacement vehicle or another reasonable solution.",
      "11.5 Any replacement vehicle will be subject to availability and applicable rental conditions.",
      "11.6 The Hirer must cooperate with RENTZI in arranging vehicle recovery, repairs or replacement.",
      "11.7 Where a breakdown is not caused by the Hirer\x27s misuse or breach of the agreement, RENTZI will consider the appropriate remedy in accordance with the Consumer Guarantees Act 1993 and other applicable laws.",
    ],
  },
  {
    number: "12",
    title: "Rental extensions and late returns",
    items: [
      "12.1 The Hirer must return the vehicle by the date, time and location specified in the rental agreement.",
      "12.2 A rental extension must be requested and approved by RENTZI before the original return time.",
      "12.3 An extension is not confirmed until RENTZI provides written approval and confirms any additional charges.",
      "12.4 RENTZI may decline an extension due to vehicle availability, existing bookings, maintenance requirements or other reasonable operational considerations.",
      "12.5 If the vehicle is returned late without an approved extension, additional rental charges may apply at the applicable rate disclosed in the rental agreement.",
      "12.6 Any late return charge or penalty must be clearly disclosed in the individual rental agreement.",
      "12.7 The Hirer must contact RENTZI immediately if circumstances arise that may prevent the vehicle from being returned on time.",
      "12.8 The Hirer remains responsible for the vehicle until it has been returned to RENTZI or another return arrangement has been expressly agreed.",
    ],
  },
  {
    number: "13",
    title: "Early returns and cancellation",
    items: [
      "13.1 The cancellation conditions applicable to a booking will be disclosed at the time of booking.",
      "13.2 If the Hirer wishes to cancel a booking, the Hirer must notify RENTZI or the applicable booking platform in accordance with the cancellation procedure.",
      "13.3 Refund eligibility will depend on the booking type, cancellation notice, applicable cancellation policy and any non-refundable charges disclosed before payment.",
      "13.4 If the Hirer returns the vehicle earlier than the agreed return time, any refund or adjustment will be determined in accordance with the early-return conditions disclosed in the booking confirmation.",
      "13.5 Unless expressly agreed otherwise, returning a vehicle early does not automatically entitle the Hirer to a refund for unused rental days.",
      "13.6 RENTZI may cancel or refuse a rental where the Hirer fails to meet driver eligibility, identity verification or payment requirements, or where there are reasonable safety, fraud or legal concerns.",
      "13.7 If RENTZI cancels a confirmed booking and cannot provide an agreed alternative, RENTZI will refund amounts paid for the service not provided, subject to applicable law.",
      "13.8 Nothing in this clause limits any cancellation or refund rights available under New Zealand law.",
    ],
  },
  {
    number: "14",
    title: "Fuel and refuelling",
    items: [
      "14.1 The vehicle\x27s fuel level will be recorded at collection.",
      "14.2 Unless the booking confirmation states otherwise, the Hirer must return the vehicle with the same fuel level as recorded at collection.",
      "14.3 If the vehicle is returned with less fuel than required, RENTZI may charge for the fuel required to restore the recorded level and any disclosed refuelling service charge.",
      "14.4 The Hirer must use the correct fuel type specified for the vehicle.",
      "14.5 The Hirer will be responsible for reasonable costs arising from incorrect fuel use, subject to the applicable protection terms and law.",
      "14.6 The Hirer must not return a vehicle with an empty fuel tank unless that condition was expressly agreed.",
    ],
  },
  {
    number: "15",
    title: "Hybrid and electric vehicles",
    items: [
      "15.1 Hybrid and electric vehicles must be operated in accordance with the manufacturer\x27s instructions.",
      "15.2 The Hirer must use compatible charging equipment and approved charging facilities.",
      "15.3 The Hirer must not interfere with, modify or attempt to repair the vehicle\x27s battery, charging system or electrical components.",
      "15.4 The battery charge level at collection will be recorded in the vehicle inspection report.",
      "15.5 Unless the booking confirmation states otherwise, the Hirer must return the vehicle with a battery charge level reasonably equivalent to the level recorded at collection.",
      "15.6 Where the vehicle is returned below the agreed charge level, RENTZI may charge reasonable charging costs and any disclosed charging service fee.",
      "15.7 The Hirer must plan charging stops appropriately and must not allow an electric vehicle to become stranded due to avoidable battery depletion.",
      "15.8 Any charging cables, adaptors or accessories supplied with the vehicle must be returned in the same condition.",
      "15.9 The Hirer is responsible for any loss or damage caused by misuse of charging equipment or failure to follow the manufacturer\x27s instructions, subject to the applicable protection terms and law.",
    ],
  },
  {
    number: "16",
    title: "Traffic infringements, tolls and parking",
    items: [
      "16.1 The Hirer is responsible for traffic infringements, parking charges, tolls and other road-use charges incurred during the rental period, to the extent permitted by law.",
      "16.2 Where RENTZI receives an infringement notice or toll notice relating to the rental period, RENTZI may provide the relevant Hirer or driver details to the issuing authority where legally permitted or required.",
      "16.3 The Hirer must provide reasonable assistance to RENTZI in identifying the driver responsible for an infringement.",
      "16.4 Where permitted by law, RENTZI may transfer or nominate liability to the Hirer or the responsible driver.",
      "16.5 Any administration fee associated with processing an infringement or toll will only be charged if it has been disclosed in the individual rental agreement and is legally permitted.",
      "16.6 If RENTZI intends to debit an infringement fee to the Hirer\x27s credit card under the Land Transport Rule: Operator Licensing 2017, the required notice, written acknowledgement, supporting documents and procedures will be followed.",
      "16.7 The Hirer retains the right to challenge, complain about, query or object to an alleged infringement with the issuing enforcement authority and to seek a court hearing within the applicable statutory time limits.",
      "16.8 RENTZI will not charge an infringement amount to a payment card unless the applicable legal requirements have been met.",
    ],
  },
  {
    number: "17",
    title: "Cleaning, smoking and vehicle condition",
    items: [
      "17.1 The vehicle must be returned in a reasonably clean condition, allowing for normal use during the rental period.",
      "17.2 Smoking and vaping are not permitted inside RENTZI vehicles.",
      "17.3 The Hirer must not allow the vehicle to be used in a way that causes excessive dirt, stains, odours or damage.",
      "17.4 If the vehicle requires specialist cleaning beyond normal cleaning, RENTZI may charge a reasonable cleaning fee where the charge and circumstances have been disclosed.",
      "17.5 Any cleaning charge must be proportionate to the actual cleaning required and supported by reasonable evidence.",
      "17.6 The Hirer must not remove, damage or tamper with vehicle accessories, equipment, identification labels or safety devices.",
      "17.7 All supplied keys, charging cables, child seats and other accessories must be returned at the end of the rental.",
    ],
  },
  {
    number: "18",
    title: "Nationwide travel, ferry crossings and restricted areas",
    items: [
      "18.1 RENTZI vehicles may be driven throughout New Zealand, subject to the conditions of the rental agreement, insurance and any vehicle-specific restrictions.",
      "18.2 The Hirer must obtain RENTZI\x27s written approval before taking a vehicle on an inter-island ferry or other vehicle-carrying vessel.",
      "18.3 Ferry travel may be subject to additional conditions, charges, availability and insurance requirements.",
      "18.4 The Hirer must not take the vehicle outside New Zealand without RENTZI\x27s prior written approval.",
      "18.5 The Hirer must not drive the vehicle in restricted, unsafe or prohibited areas, including roads or tracks unsuitable for the vehicle.",
      "18.6 Any geographic or road restrictions applicable to a particular vehicle will be disclosed in the booking or individual rental agreement.",
    ],
  },
  {
    number: "19",
    title: "Airport collections, deliveries and one-way rentals",
    items: [
      "19.1 Airport collections and returns are subject to the arrangements confirmed in the booking.",
      "19.2 The Hirer must follow the collection or return instructions provided by RENTZI.",
      "19.3 Airport parking, delivery, collection or after-hours charges will be disclosed before the booking is confirmed.",
      "19.4 The Hirer must not leave the vehicle at an airport or other location different from the agreed return location without RENTZI\x27s approval.",
      "19.5 One-way rentals are subject to availability and may attract a relocation or collection fee.",
      "19.6 If the Hirer fails to return the vehicle to the agreed location, the Hirer may be responsible for reasonable recovery or relocation costs, where properly incurred and legally recoverable.",
    ],
  },
  {
    number: "20",
    title: "Vehicle recovery and termination",
    items: [
      "20.1 RENTZI may take reasonable steps to recover a vehicle where the rental agreement has expired, the vehicle has not been returned, or there are reasonable grounds to believe that the vehicle is being used unlawfully or in serious breach of the agreement.",
      "20.2 RENTZI will act in accordance with applicable law and will not use unlawful force, trespass or other unlawful methods to recover a vehicle.",
      "20.3 RENTZI may terminate the rental agreement where the Hirer materially breaches the agreement, fails to make required payments, provides false information or creates a serious safety or security risk.",
      "20.4 Where reasonably practicable, RENTZI will notify the Hirer and provide an opportunity to remedy a breach before termination.",
      "20.5 If a rental is terminated, the Hirer must cooperate with the safe and lawful return of the vehicle.",
      "20.6 The Hirer remains responsible for properly payable charges and liabilities arising before termination, subject to the protection terms and applicable law.",
    ],
  },
  {
    number: "21",
    title: "Personal information, vehicle tracking and privacy",
    items: [
      "21.1 RENTZI may collect personal information reasonably necessary to manage bookings, verify identity and driving eligibility, administer rentals, process payments, manage insurance claims and meet legal obligations.",
      "21.2 Information collected may include names, contact details, addresses, driver licence information, payment information, booking details, vehicle inspection records, photographs, incident information and communications with RENTZI.",
      "21.3 RENTZI may disclose relevant information to service providers, payment processors, insurers, roadside assistance providers, booking platforms, enforcement authorities and other parties where reasonably necessary for the rental service or permitted by law.",
      "21.4 Some vehicles may be equipped with GPS or telematics systems. Where fitted, these systems may collect location, mileage, vehicle status or other operational information.",
      "21.5 Vehicle tracking information may be used for fleet management, vehicle recovery, security, maintenance, safety and investigating suspected misuse or breaches of the rental agreement.",
      "21.6 RENTZI will handle personal information in accordance with the Privacy Act 2020 and its Privacy Policy.",
      "21.7 Personal information will be retained only for as long as reasonably necessary for the purposes for which it was collected, subject to legal record-keeping requirements.",
      "21.8 The Hirer may request access to or correction of personal information held by RENTZI, subject to applicable law.",
    ],
  },
  {
    number: "22",
    title: "Third-party booking platforms",
    items: [
      "22.1 Bookings made through third-party platforms may be subject to additional booking, payment, cancellation and refund terms imposed by the relevant platform.",
      "22.2 The Hirer must comply with the booking conditions disclosed by the platform and the applicable RENTZI rental agreement.",
      "22.3 Where a third-party platform collects the rental payment, refunds or booking changes may need to be processed through that platform.",
      "22.4 RENTZI\x27s vehicle-use, driver, insurance, damage, safety and return conditions continue to apply unless expressly varied in writing.",
      "22.5 If there is an inconsistency between a third-party platform\x27s booking terms and RENTZI\x27s rental agreement, the terms governing the particular issue will be determined by the booking arrangement and applicable law.",
    ],
  },
  {
    number: "23",
    title: "Personal belongings",
    items: [
      "23.1 The Hirer is responsible for checking the vehicle before returning it and removing all personal belongings.",
      "23.2 RENTZI is not responsible for personal belongings left in a vehicle except to the extent required by law.",
      "23.3 If RENTZI finds lost property, it will take reasonable steps to contact the Hirer where the Hirer can be identified.",
      "23.4 Any costs associated with returning or sending lost property may be charged where disclosed and reasonably incurred.",
    ],
  },
  {
    number: "24",
    title: "Limitation of liability and statutory rights",
    items: [
      "24.1 Nothing in these terms excludes, restricts or modifies any rights or remedies that cannot lawfully be excluded or restricted under New Zealand law.",
      "24.2 RENTZI will provide its rental services with reasonable care and skill and will meet applicable obligations under the Consumer Guarantees Act 1993 and Fair Trading Act 1986.",
      "24.3 To the extent permitted by law, RENTZI is not responsible for indirect or consequential loss arising from circumstances outside its reasonable control.",
      "24.4 Nothing in this agreement excludes liability for fraud, deliberate wrongdoing or any liability that cannot lawfully be excluded.",
      "24.5 Any liability limitation must be interpreted consistently with applicable New Zealand consumer and contract law.",
    ],
  },
  {
    number: "25",
    title: "Complaints and disputes",
    items: [
      "25.1 If the Hirer has a concern or complaint, the Hirer should contact RENTZI using the contact details provided in the booking confirmation.",
      "25.2 RENTZI will review the complaint and may request supporting information, photographs, receipts or other relevant documents.",
      "25.3 RENTZI will endeavour to resolve complaints fairly and within a reasonable timeframe.",
      "25.4 If the parties cannot resolve a dispute directly, either party may use any applicable dispute resolution process or pursue their legal rights.",
      "25.5 Nothing in this clause prevents the Hirer from contacting the relevant New Zealand regulatory or consumer protection authority.",
    ],
  },
  {
    number: "26",
    title: "General provisions",
    items: [
      "26.1 The individual rental agreement, booking confirmation, vehicle inspection report and these terms should be read together.",
      "26.2 If a provision of these terms is found to be invalid or unenforceable, the remaining provisions will continue to apply to the extent permitted by law.",
      "26.3 RENTZI may update these website terms from time to time. The version applicable to a particular rental will be the version properly incorporated into that rental agreement.",
      "26.4 Changes to a confirmed rental must be agreed in writing.",
      "26.5 The rental agreement is governed by the laws of New Zealand.",
      "26.6 The Hirer may request an explanation of any provision of the rental agreement before signing or accepting the vehicle.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 md:px-8">
      <p className="eyebrow">RENTZI LIMITED</p>
      <h1 className="mt-2 font-display text-3xl font-semibold text-ink md:text-4xl">
        Terms and Conditions
      </h1>
      <p className="mt-3 text-sm text-stone">
        Governed by the laws of New Zealand, including the Consumer Guarantees Act 1993,
        Fair Trading Act 1986, Privacy Act 2020, and Land Transport Act 1998.
      </p>

      <div className="mt-8 space-y-6">
        {SECTIONS.map((sec) => (
          <section
            key={sec.number}
            className="rounded-sm border border-fog bg-white p-6"
          >
            <h2 className="font-display text-lg font-semibold text-ink">
              {sec.number.replace(/b$/, "")}. {sec.title}
            </h2>
            {sec.intro && (
              <p className="mt-2 text-sm text-stone">{sec.intro}</p>
            )}
            <div className="mt-3 space-y-2 text-sm leading-relaxed text-stone">
              {sec.items.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
            {sec.bullets && (
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-stone">
                {sec.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
