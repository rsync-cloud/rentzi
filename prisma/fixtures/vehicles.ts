// Fixture vehicles - identified by internalNotes = '[FIXTURE]'.
// Safe to remove once real fleet data is entered via /admin/vehicles.

export type VehicleFixture = {
  rego: string;
  make: string;
  model: string;
  year: number;
  categorySlug: string;
  type: string;
  colour: string;
  seats: number;
  doors: number;
  transmission: string;
  fuelType: string;
  locationName: string;
  dailyRate: number;
  weekendRate: number;
  weeklyRate: number;
  monthlyRate: number;
  deposit: number;
  oneWayEligible: boolean;
  features: string[];
  description: string;
  photoUrls: string[];
};

const SB = process.env.NEXT_PUBLIC_SUPABASE_URL!;

export const vehicles: VehicleFixture[] = [
  {
    rego: "FDM101", make: "BMW", model: "523i", year: 2021,
    categorySlug: "sedan", type: "Sedan", colour: "Alpine White",
    seats: 5, doors: 4, transmission: "Automatic", fuelType: "Petrol",
    locationName: "Auckland",
    dailyRate: 11900, weekendRate: 21000, weeklyRate: 62000, monthlyRate: 240000,
    deposit: 500000, oneWayEligible: true,
    features: ["Leather seats", "Apple CarPlay", "Reversing camera", "Parking sensors", "Adaptive cruise"],
    description: "A properly driver-focused sedan. Smooth on the Southern Motorway, quiet on gravel, and economical enough for a week of touring.",
    photoUrls: [1,2,3].map(i => `${SB}/storage/v1/object/public/vehicles/FDM101-${i}.jpg`),
  },
  {
    rego: "FDM102", make: "BMW", model: "X3", year: 2022,
    categorySlug: "suv", type: "SUV", colour: "Black Sapphire",
    seats: 5, doors: 5, transmission: "Automatic", fuelType: "Petrol",
    locationName: "Hamilton",
    dailyRate: 13900, weekendRate: 24000, weeklyRate: 72000, monthlyRate: 280000,
    deposit: 500000, oneWayEligible: true,
    features: ["AWD", "Leather seats", "Apple CarPlay", "Reversing camera", "Roof rails"],
    description: "Raised seating with all-wheel-drive confidence. Handles the Waikato back roads without complaint.",
    photoUrls: [1,2,3].map(i => `${SB}/storage/v1/object/public/vehicles/FDM102-${i}.jpeg`),
  },
  {
    rego: "FDM103", make: "Toyota", model: "Alphard", year: 2023,
    categorySlug: "van", type: "Van", colour: "Pearl White",
    seats: 7, doors: 5, transmission: "Automatic", fuelType: "Petrol",
    locationName: "Auckland",
    dailyRate: 16900, weekendRate: 29000, weeklyRate: 88000, monthlyRate: 340000,
    deposit: 500000, oneWayEligible: false,
    features: ["7 seats", "Captain chairs", "Sliding door", "Reverse camera", "Apple CarPlay"],
    description: "The business-class van. Powered sliding doors, captain chairs, and more room than any SUV can offer.",
    photoUrls: [1,2,3].map(i => `${SB}/storage/v1/object/public/vehicles/FDM103-${i}.jpeg`),
  },
];
