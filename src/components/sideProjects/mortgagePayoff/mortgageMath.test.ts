import { initialScenarios, readMortgageForm } from "./mortgageForm";
import {
  compareMortgage,
  MortgageInput,
  monthlyPrincipalAndInterest,
  paymentDate,
  paymentMonthFromDate,
  toCents,
} from "./mortgageMath";

const cents = toCents;
const mortgage: MortgageInput = {
  balance: cents(300_000),
  annualRate: 6,
  termMonths: 360,
  extraPayments: [],
  costs: {
    monthlyEscrow: 0,
    escrowGrowth: 0,
    annualTaxes: 0,
    taxGrowth: 0,
    annualInsurance: 0,
    insuranceGrowth: 0,
    hoaAmount: 0,
    hoaEvery: 12,
  },
};

test("calculates a fixed-rate payment and settles the final balance", () => {
  const { baseline, minimumPayment } = compareMortgage(mortgage);
  expect(minimumPayment).toBe(cents(1798.65));
  expect(baseline[0]).toMatchObject({
    principal: cents(298.65),
    interest: cents(1500),
    extra: 0,
  });
  expect(baseline).toHaveLength(360);
  expect(baseline[359]).toMatchObject({
    balance: 0,
    cumulative: { principal: mortgage.balance },
  });
  expect(monthlyPrincipalAndInterest(cents(100_000), 4, 360)).toBe(
    cents(477.42),
  );
});

test("compares a monthly housing target after escrow and HOA and accounts for increases", () => {
  const { minimumHousingPayment, plan, baseline } = compareMortgage({
    ...mortgage,
    contractualPayment: cents(2000),
    targetHousingPayment: cents(3000),
    costs: {
      ...mortgage.costs,
      annualTaxes: cents(7_200),
      taxGrowth: 10,
      annualInsurance: cents(1_800),
      hoaAmount: cents(100),
      hoaEvery: 1,
    },
  });
  expect(minimumHousingPayment).toBe(cents(2850));
  expect(plan[0]).toMatchObject({
    escrow: cents(750),
    taxes: cents(600),
    insurance: cents(150),
    hoa: cents(100),
    extra: cents(150),
    total: cents(3000),
  });
  expect(plan[12]).toMatchObject({ escrow: cents(810), extra: cents(90) });
  expect(plan[24].extra).toBe(cents(24));
  expect(plan[36].extra).toBe(0);
  expect(plan[36].total).toBeGreaterThan(cents(3000));
  expect(plan.length).toBeLessThanOrEqual(baseline.length);
  expect(plan[plan.length - 1].cumulative.interest).toBeLessThan(
    baseline[baseline.length - 1].cumulative.interest,
  );
});

test("adds overlapping extra payments in the right months and caps them at the remaining balance", () => {
  const { plan, baseline } = compareMortgage({
    ...mortgage,
    balance: cents(120_000),
    annualRate: 0,
    termMonths: 120,
    extraPayments: [
      {
        firstMonth: 6,
        amount: cents(5_000),
        repeatEvery: 6,
        destination: "mortgage",
      },
      { firstMonth: 12, amount: cents(15_000), destination: "mortgage" },
      { firstMonth: 48, amount: cents(200_000), destination: "mortgage" },
    ],
  });
  expect(plan[4].extra).toBe(0);
  expect(plan[5].extra).toBe(cents(5_000));
  expect(plan[11].extra).toBe(cents(20_000));
  expect(plan).toHaveLength(48);
  expect(plan[47]).toMatchObject({ balance: 0, extra: cents(22_000) });
  expect(plan[47].cumulative.principal).toBe(cents(120_000));
  expect(baseline).toHaveLength(120);
  expect(baseline[5].interest).toBe(0);
});

test("preserves the payment month when switching between relative and calendar dates", () => {
  expect(paymentDate("2026-01-31", 1).toISOString().slice(0, 10)).toBe(
    "2026-02-28",
  );
  expect(paymentDate("2026-01-31", 2).toISOString().slice(0, 10)).toBe(
    "2026-03-31",
  );
  expect(paymentDate("2026-01-31", 42).toISOString().slice(0, 7)).toBe(
    "2029-07",
  );
  expect(paymentMonthFromDate("2026-01-31", "2029-07")).toBe(42);
});

test("starts with user inputs and builds every demonstration schedule", () => {
  expect(readMortgageForm(initialScenarios.custom).input).toBeUndefined();
  expect(initialScenarios.custom).toMatchObject({
    hoa: "",
    hoaEvery: 12,
    marketReturn: "10",
  });
  for (const [key, scenario] of Object.entries(initialScenarios)) {
    if (key === "custom") continue;
    const { input } = readMortgageForm(scenario);
    expect(input).toBeDefined();
    expect(compareMortgage(input!).baseline.length).toBeGreaterThan(0);
  }
});

test("reserves annual HOA dues every month and records the bill separately from escrow", () => {
  const { plan, firstMonth, hoaReserve, minimumHousingPayment } =
    compareMortgage({
      ...mortgage,
      contractualPayment: cents(2000),
      targetHousingPayment: cents(3000),
      costs: {
        ...mortgage.costs,
        monthlyEscrow: cents(750),
        hoaAmount: cents(1200),
      },
    });
  expect(firstMonth).toMatchObject({ hoa: 0, escrow: cents(750) });
  expect(hoaReserve).toBe(cents(100));
  expect(minimumHousingPayment).toBe(cents(2850));
  expect(plan[0]).toMatchObject({ extra: cents(150), hoa: 0 });
  expect(plan[11]).toMatchObject({
    extra: cents(150),
    hoa: cents(1200),
    escrow: cents(750),
  });
  expect(plan[12].hoa).toBe(0);
});

test("uses the same budget in both strategies and reinvests freed loan payments", () => {
  const { plan, baseline, investments } = compareMortgage({
    ...mortgage,
    balance: cents(1200),
    annualRate: 0,
    termMonths: 12,
    investment: {
      startingBalance: cents(100),
      annualReturn: 0,
      contribution: cents(20),
      contributionEvery: 3,
    },
    extraPayments: [
      { firstMonth: 1, amount: cents(600), destination: "mortgage" },
      { firstMonth: 6, amount: cents(50), destination: "investment" },
    ],
  });
  expect(plan).toHaveLength(6);
  expect(plan[5]).toMatchObject({ extra: 0, principal: cents(100) });
  expect(baseline).toHaveLength(12);
  expect(investments![1]).toMatchObject({
    plan: cents(100),
    investInstead: cents(700),
  });
  expect(investments![6].planDeposits).toBe(cents(90));
  expect(investments![7].planDeposits).toBe(cents(190));
  expect(investments![12]).toMatchObject({
    plan: cents(830),
    investInstead: cents(830),
  });
});

test("compounds the starting investment balance at the effective annual return", () => {
  const { investments } = compareMortgage({
    ...mortgage,
    balance: cents(1200),
    annualRate: 0,
    termMonths: 12,
    investment: {
      startingBalance: cents(1000),
      annualReturn: 10,
      contribution: 0,
      contributionEvery: 1,
    },
  });
  expect(investments![12]).toMatchObject({
    plan: cents(1100),
    investInstead: cents(1100),
    planDeposits: 0,
  });
});

test("shows how the end-of-term advantage changes with the assumed return", () => {
  const example = readMortgageForm(initialScenarios.highRate).input!;
  const compareAt = (annualReturn: number) =>
    compareMortgage({
      ...example,
      investment: { ...example.investment!, annualReturn },
    }).investments![example.termMonths];

  const slowMarket = compareAt(3);
  const fastMarket = compareAt(10);
  expect(slowMarket.plan).toBeGreaterThan(slowMarket.investInstead);
  expect(fastMarket.investInstead).toBeGreaterThan(fastMarket.plan);
});

test("applies the two mortgage-only windfalls after 12 and 54 payments", () => {
  const { input } = readMortgageForm(initialScenarios.lumpSum);
  const { plan, investments } = compareMortgage(input!);
  expect(investments).toBeUndefined();
  expect(
    plan
      .filter((row) => row.extra > 0)
      .map(({ month, extra }) => [month, extra]),
  ).toEqual([
    [12, cents(100_000)],
    [54, cents(40_000)],
  ]);
});
