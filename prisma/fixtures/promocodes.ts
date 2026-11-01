export const promoCodes = [
  {
    code: "WELCOME10",
    type: "Percent",
    value: 10,
    active: true,
    minDays: 3,
  },
  {
    code: "FLAT20",
    type: "Fixed",
    value: 2000,  // $20 in cents
    active: true,
    minSpend: 20000,  // $200 in cents
  },
];
