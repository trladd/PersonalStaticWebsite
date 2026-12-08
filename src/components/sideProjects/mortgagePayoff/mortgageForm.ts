import {
  Cadence,
  ExtraPayment,
  MAX_TERM_MONTHS,
  MortgageInput,
  PaymentDestination,
  monthlyPrincipalAndInterest,
  toCents,
} from "./mortgageMath";

export interface ExtraDraft {
  id: number;
  amount: string;
  year: string;
  month: string;
  calendarDay?: number;
  interval: string;
  destination: PaymentDestination;
}

export interface MortgageForm {
  balance: string;
  rate: string;
  years: string;
  months: string;
  target: string;
  contractualPayment: string;
  useDates: boolean;
  startDate: string;
  escrowMode: "none" | "combined" | "breakdown";
  escrow: string;
  escrowGrowth: string;
  taxes: string;
  taxGrowth: string;
  insurance: string;
  insuranceGrowth: string;
  hoa: string;
  hoaEvery: Cadence;
  includeInvestment: boolean;
  marketReturn: string;
  investmentBalance: string;
  investmentContribution: string;
  investmentEvery: Cadence;
  extras: ExtraDraft[];
}

const emptyForm: MortgageForm = {
  balance: "",
  rate: "",
  years: "30",
  months: "0",
  target: "",
  contractualPayment: "",
  useDates: false,
  startDate: "",
  escrowMode: "none",
  escrow: "",
  escrowGrowth: "5",
  taxes: "",
  taxGrowth: "4",
  insurance: "",
  insuranceGrowth: "6",
  hoa: "",
  hoaEvery: 12,
  includeInvestment: false,
  marketReturn: "10",
  investmentBalance: "",
  investmentContribution: "",
  investmentEvery: 1,
  extras: [],
};

const exampleLoan = { ...emptyForm, balance: "450000", rate: "6" };

export const scenarioLabels = {
  custom: "Your inputs",
  lumpSum: "$100,000 after one year, $40,000 after 4½ years",
  recurring: "$5,000 toward the mortgage every six months",
  investWindfall: "Invest a $100,000 windfall instead",
  splitWindfalls:
    "$15,000 to the mortgage, $25,000 to stocks three years later",
  risingCosts: "$3,000 monthly budget with rising taxes and annual HOA",
  lowRate: "Low-rate mortgage, quarterly investing",
  highRate: "High-rate mortgage, lower market returns",
  roundUp: "Round the monthly payment up to $2,000",
  annualExtra: "Make one extra mortgage payment each year",
  retirement: "Pay off an existing loan in about 10 years",
  splitMonthly: "Split $500 a month between principal and investing",
  flatMarket: "Compare extra payments in a flat stock market",
};

export const scenarioGroups = [
  {
    label: "Extra mortgage payments",
    keys: ["lumpSum", "roundUp", "annualExtra", "recurring"],
  },
  {
    label: "Existing loans and housing costs",
    keys: ["retirement", "risingCosts"],
  },
  {
    label: "Mortgage or investing",
    keys: [
      "splitMonthly",
      "flatMarket",
      "investWindfall",
      "splitWindfalls",
      "lowRate",
      "highRate",
    ],
  },
] as const satisfies readonly {
  label: string;
  keys: readonly Exclude<keyof typeof scenarioLabels, "custom">[];
}[];

const extraExample = (
  id: number,
  amount: string,
  year: string,
  month: string,
  destination: PaymentDestination = "mortgage",
  interval = "",
): ExtraDraft => ({ id, amount, year, month, destination, interval });

export const initialScenarios: Record<
  keyof typeof scenarioLabels,
  MortgageForm
> = {
  custom: emptyForm,
  lumpSum: {
    ...exampleLoan,
    extras: [
      extraExample(1, "100000", "1", "12"),
      extraExample(7, "40000", "5", "6"),
    ],
  },
  recurring: {
    ...exampleLoan,
    extras: [extraExample(2, "5000", "1", "6", "mortgage", "6")],
  },
  investWindfall: {
    ...exampleLoan,
    includeInvestment: true,
    extras: [extraExample(3, "100000", "1", "12", "investment")],
  },
  splitWindfalls: {
    ...exampleLoan,
    includeInvestment: true,
    investmentBalance: "15000",
    investmentContribution: "250",
    useDates: true,
    startDate: "2027-01-01",
    extras: [
      extraExample(4, "15000", "1", "6"),
      extraExample(5, "25000", "4", "6", "investment"),
    ],
  },
  risingCosts: {
    ...exampleLoan,
    balance: "300000",
    contractualPayment: "2000",
    target: "3000",
    escrowMode: "breakdown",
    taxes: "7200",
    taxGrowth: "4",
    insurance: "1800",
    insuranceGrowth: "3",
    hoa: "1200",
    includeInvestment: true,
  },
  lowRate: {
    ...exampleLoan,
    rate: "3.25",
    target: "2400",
    hoa: "210",
    hoaEvery: 3,
    includeInvestment: true,
    marketReturn: "7",
    investmentBalance: "25000",
    investmentContribution: "1000",
    investmentEvery: 3,
  },
  highRate: {
    ...exampleLoan,
    rate: "8",
    years: "20",
    target: "4500",
    includeInvestment: true,
    marketReturn: "4",
    investmentContribution: "200",
    extras: [extraExample(6, "20000", "3", "12")],
  },
  roundUp: {
    ...exampleLoan,
    balance: "300000",
    target: "2000",
  },
  annualExtra: {
    ...exampleLoan,
    balance: "300000",
    extras: [extraExample(8, "1798.65", "1", "12", "mortgage", "12")],
  },
  retirement: {
    ...exampleLoan,
    balance: "185000",
    rate: "4.25",
    years: "18",
    months: "6",
    target: "1900",
    useDates: true,
    startDate: "2027-01-31",
  },
  splitMonthly: {
    ...exampleLoan,
    balance: "300000",
    target: "2048.65",
    includeInvestment: true,
    marketReturn: "7",
    investmentContribution: "250",
  },
  flatMarket: {
    ...exampleLoan,
    balance: "300000",
    target: "2100",
    includeInvestment: true,
    marketReturn: "0",
    investmentBalance: "10000",
  },
};

export function extraPaymentMonth({ year, month }: ExtraDraft): number {
  return (Number(year) - 1) * 12 + Number(month);
}

function within(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}

export function readMortgageForm(
  form: MortgageForm,
): { input: MortgageInput; error?: never } | { input?: never; error: string } {
  const balance = toCents(Number(form.balance));
  const annualRate = Number(form.rate);
  const years = Number(form.years);
  const months = Number(form.months);
  const termMonths = years * 12 + months;
  if (!form.balance.trim() || !form.rate.trim()) {
    return {
      error:
        "Enter your balance and interest rate to see the payoff comparison.",
    };
  }
  if (!within(balance, 1, 10_000_000_000) || !within(annualRate, 0, 30)) {
    return {
      error:
        "Enter a balance up to $100 million and an annual rate from 0% to 30%.",
    };
  }
  if (
    !Number.isInteger(years) ||
    !Number.isInteger(months) ||
    !within(years, 0, 50) ||
    !within(months, 0, 11) ||
    !within(termMonths, 1, MAX_TERM_MONTHS)
  ) {
    return { error: "Enter a term between 1 month and 50 years." };
  }

  const costs = {
    monthlyEscrow:
      form.escrowMode === "combined" ? toCents(Number(form.escrow)) : 0,
    escrowGrowth:
      form.escrowMode === "combined" ? Number(form.escrowGrowth) : 0,
    annualTaxes:
      form.escrowMode === "breakdown" ? toCents(Number(form.taxes)) : 0,
    taxGrowth: form.escrowMode === "breakdown" ? Number(form.taxGrowth) : 0,
    annualInsurance:
      form.escrowMode === "breakdown" ? toCents(Number(form.insurance)) : 0,
    insuranceGrowth:
      form.escrowMode === "breakdown" ? Number(form.insuranceGrowth) : 0,
    hoaAmount: toCents(Number(form.hoa)),
    hoaEvery: form.hoaEvery,
  };
  if (
    ![
      costs.monthlyEscrow,
      costs.annualTaxes,
      costs.annualInsurance,
      costs.hoaAmount,
    ].every((amount) => within(amount, 0, 100_000_000)) ||
    ![costs.escrowGrowth, costs.taxGrowth, costs.insuranceGrowth].every(
      (growth) => within(growth, 0, 20),
    )
  ) {
    return {
      error:
        "Enter nonnegative housing costs up to $1 million per field and annual increases from 0% to 20%.",
    };
  }

  const contractualPayment = form.contractualPayment
    ? toCents(Number(form.contractualPayment))
    : undefined;
  const targetHousingPayment = form.target
    ? toCents(Number(form.target))
    : undefined;
  if (
    contractualPayment !== undefined &&
    !within(
      contractualPayment,
      monthlyPrincipalAndInterest(balance, annualRate, termMonths),
      10_000_000_000,
    )
  ) {
    return {
      error:
        "The contractual principal and interest payment must cover the calculated minimum for the balance and term you entered.",
    };
  }
  if (
    targetHousingPayment !== undefined &&
    !within(targetHousingPayment, 0, 10_000_000_000)
  ) {
    return { error: "Enter a monthly target from $0 to $100 million." };
  }

  const investment = form.includeInvestment
    ? {
        startingBalance: toCents(Number(form.investmentBalance)),
        annualReturn: Number(form.marketReturn),
        contribution: toCents(Number(form.investmentContribution)),
        contributionEvery: form.investmentEvery,
      }
    : undefined;
  if (
    investment &&
    (!form.marketReturn.trim() ||
      !within(investment.annualReturn, -99, 25) ||
      !within(investment.startingBalance, 0, 10_000_000_000) ||
      !within(investment.contribution, 0, 100_000_000))
  ) {
    return {
      error:
        "Enter an annual market return from −99% to 25%, a starting balance up to $100 million, and a recurring contribution up to $1 million.",
    };
  }

  const extraPayments: ExtraPayment[] = [];
  for (let index = 0; index < form.extras.length; index += 1) {
    const extra = form.extras[index];
    if (
      !extra.amount.trim() ||
      (extra.destination === "investment" && !investment)
    ) {
      continue;
    }
    const firstMonth = extraPaymentMonth(extra);
    const amount = toCents(Number(extra.amount));
    const repeatEvery = extra.interval ? Number(extra.interval) : undefined;
    if (
      !Number.isInteger(Number(extra.year)) ||
      !Number.isInteger(Number(extra.month)) ||
      !within(Number(extra.month), 1, 12) ||
      !within(firstMonth, 1, termMonths) ||
      !within(amount, 1, 10_000_000_000) ||
      (repeatEvery !== undefined &&
        (!Number.isInteger(repeatEvery) ||
          !within(repeatEvery, 1, MAX_TERM_MONTHS)))
    ) {
      return {
        error: `Check extra payment ${index + 1}. Enter a positive amount, a month within the loan term, and a whole-month interval if it repeats.`,
      };
    }
    extraPayments.push({
      firstMonth,
      amount,
      repeatEvery,
      destination: extra.destination,
    });
  }

  return {
    input: {
      balance,
      annualRate,
      termMonths,
      contractualPayment,
      targetHousingPayment,
      costs,
      extraPayments,
      investment,
    },
  };
}
