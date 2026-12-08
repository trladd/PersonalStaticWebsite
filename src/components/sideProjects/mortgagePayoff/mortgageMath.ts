export const MAX_TERM_MONTHS = 600;

export type Cadence = 1 | 3 | 6 | 12;
export type PaymentDestination = "mortgage" | "investment";

export interface ExtraPayment {
  firstMonth: number;
  amount: number;
  repeatEvery?: number;
  destination: PaymentDestination;
}

export interface InvestmentInput {
  startingBalance: number;
  annualReturn: number;
  contribution: number;
  contributionEvery: Cadence;
}

export interface HousingCosts {
  monthlyEscrow: number;
  escrowGrowth: number;
  annualTaxes: number;
  taxGrowth: number;
  annualInsurance: number;
  insuranceGrowth: number;
  hoaAmount: number;
  hoaEvery: Cadence;
}

export interface MortgageInput {
  balance: number;
  annualRate: number;
  termMonths: number;
  contractualPayment?: number;
  targetHousingPayment?: number;
  costs: HousingCosts;
  extraPayments: ExtraPayment[];
  investment?: InvestmentInput;
}

// All money entering and leaving the model is expressed in integer cents.
export interface PaymentAmounts {
  principal: number;
  interest: number;
  extra: number;
  escrow: number;
  taxes: number;
  insurance: number;
  hoa: number;
  total: number;
}

export interface PaymentRow extends PaymentAmounts {
  month: number;
  balance: number;
  cumulative: PaymentAmounts;
}

export function toCents(dollars: number): number {
  return Math.round(dollars * 100);
}

export function monthlyPrincipalAndInterest(
  balance: number,
  annualRate: number,
  termMonths: number,
): number {
  const rate = annualRate / 1200;
  const payment =
    rate === 0
      ? balance / termMonths
      : (balance * rate) / -Math.expm1(-termMonths * Math.log1p(rate));
  return Math.max(1, Math.round(payment));
}

function housingCostsAtMonth(costs: HousingCosts, month: number) {
  const elapsedYears = Math.floor((month - 1) / 12);
  const forecast = (amount: number, growth: number) =>
    Math.round(amount * Math.pow(1 + growth / 100, elapsedYears));
  const taxes = forecast(costs.annualTaxes / 12, costs.taxGrowth);
  const insurance = forecast(costs.annualInsurance / 12, costs.insuranceGrowth);

  return {
    taxes,
    insurance,
    escrow:
      forecast(costs.monthlyEscrow, costs.escrowGrowth) + taxes + insurance,
    hoa: month % costs.hoaEvery === 0 ? costs.hoaAmount : 0,
  };
}

export const emptyPayment: PaymentAmounts = {
  principal: 0,
  interest: 0,
  extra: 0,
  escrow: 0,
  taxes: 0,
  insurance: 0,
  hoa: 0,
  total: 0,
};

export function addPayments(
  first: PaymentAmounts,
  second: PaymentAmounts,
): PaymentAmounts {
  return {
    principal: first.principal + second.principal,
    interest: first.interest + second.interest,
    extra: first.extra + second.extra,
    escrow: first.escrow + second.escrow,
    taxes: first.taxes + second.taxes,
    insurance: first.insurance + second.insurance,
    hoa: first.hoa + second.hoa,
    total: first.total + second.total,
  };
}

function groupExtras(input: MortgageInput, destination: PaymentDestination) {
  const extrasByMonth = new Map<number, number>();
  for (const extra of input.extraPayments) {
    if (extra.destination !== destination) continue;
    const interval = extra.repeatEvery ?? input.termMonths;
    for (
      let month = extra.firstMonth;
      month <= input.termMonths;
      month += interval
    ) {
      extrasByMonth.set(month, (extrasByMonth.get(month) ?? 0) + extra.amount);
    }
  }
  return extrasByMonth;
}

function mortgageExtraBudget(
  input: MortgageInput,
  minimumPayment: number,
  escrow: number,
  lumpSum: number,
) {
  const hoaReserve = Math.round(input.costs.hoaAmount / input.costs.hoaEvery);
  return (
    Math.max(
      0,
      (input.targetHousingPayment ?? 0) -
        (minimumPayment + escrow + hoaReserve),
    ) + lumpSum
  );
}

function buildSchedule(
  input: MortgageInput,
  minimumPayment: number,
  extrasByMonth?: Map<number, number>,
): PaymentRow[] {
  const schedule: PaymentRow[] = [];
  const monthlyRate = input.annualRate / 1200;
  let balance = input.balance;
  let cumulative = emptyPayment;

  for (let month = 1; month <= input.termMonths && balance > 0; month += 1) {
    const costs = housingCostsAtMonth(input.costs, month);
    const interest = Math.round(balance * monthlyRate);
    // Settle any remaining cents on the last contractual payment.
    const scheduledPrincipal =
      month === input.termMonths
        ? balance
        : Math.min(balance, Math.max(0, minimumPayment - interest));
    const extra = Math.min(
      balance - scheduledPrincipal,
      extrasByMonth
        ? mortgageExtraBudget(
            input,
            minimumPayment,
            costs.escrow,
            extrasByMonth.get(month) ?? 0,
          )
        : 0,
    );
    const principal = scheduledPrincipal + extra;
    const payment = {
      ...costs,
      principal,
      interest,
      extra,
      total: principal + interest + costs.escrow + costs.hoa,
    };
    balance -= principal;
    cumulative = addPayments(cumulative, payment);
    schedule.push({ month, balance, cumulative, ...payment });
  }

  return schedule;
}

function compareInvestments(
  input: MortgageInput,
  investment: InvestmentInput,
  minimumPayment: number,
  mortgageExtras: Map<number, number>,
  baseline: PaymentRow[],
  plan: PaymentRow[],
) {
  const investmentExtras = groupExtras(input, "investment");
  const growthFactor = Math.pow(1 + investment.annualReturn / 100, 1 / 12);
  const balances = [
    {
      plan: investment.startingBalance,
      investInstead: investment.startingBalance,
      planDeposits: 0,
      investInsteadDeposits: 0,
    },
  ];
  let planBalance = investment.startingBalance;
  let alternateBalance = investment.startingBalance;
  let planDeposits = 0;
  let alternateDeposits = 0;
  const loanCost = (row?: PaymentRow) =>
    row ? row.principal + row.interest : 0;

  for (let month = 1; month <= input.termMonths; month += 1) {
    const { escrow } = housingCostsAtMonth(input.costs, month);
    const baselineCost = loanCost(baseline[month - 1]);
    const planCost = loanCost(plan[month - 1]);
    const budget = Math.max(
      minimumPayment +
        mortgageExtraBudget(
          input,
          minimumPayment,
          escrow,
          mortgageExtras.get(month) ?? 0,
        ),
      baselineCost,
      planCost,
    );
    const directContributions =
      (investmentExtras.get(month) ?? 0) +
      (month % investment.contributionEvery === 0
        ? investment.contribution
        : 0);
    const planDeposit = directContributions + budget - planCost;
    const alternateDeposit = directContributions + budget - baselineCost;
    planBalance = planBalance * growthFactor + planDeposit;
    alternateBalance = alternateBalance * growthFactor + alternateDeposit;
    planDeposits += planDeposit;
    alternateDeposits += alternateDeposit;
    balances.push({
      plan: Math.round(planBalance),
      investInstead: Math.round(alternateBalance),
      planDeposits,
      investInsteadDeposits: alternateDeposits,
    });
  }
  return balances;
}

export function compareMortgage(input: MortgageInput) {
  const minimumPayment =
    input.contractualPayment ??
    monthlyPrincipalAndInterest(
      input.balance,
      input.annualRate,
      input.termMonths,
    );
  const firstMonth = housingCostsAtMonth(input.costs, 1);
  const hoaReserve = Math.round(input.costs.hoaAmount / input.costs.hoaEvery);
  const mortgageExtras = groupExtras(input, "mortgage");
  const baseline = buildSchedule(input, minimumPayment);
  const plan = buildSchedule(input, minimumPayment, mortgageExtras);
  return {
    minimumPayment,
    firstMonth,
    hoaReserve,
    minimumHousingPayment: minimumPayment + firstMonth.escrow + hoaReserve,
    baseline,
    plan,
    investments: input.investment
      ? compareInvestments(
          input,
          input.investment,
          minimumPayment,
          mortgageExtras,
          baseline,
          plan,
        )
      : undefined,
  };
}

export function paymentDate(
  start: string,
  month: number,
  calendarDay?: number,
): Date {
  const [year, calendarMonth, day] = start.split("-").map(Number);
  const date = new Date(Date.UTC(year, calendarMonth - 1 + month, 1));
  const lastDay = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();
  date.setUTCDate(Math.min(calendarDay ?? day, lastDay));
  return date;
}

export function paymentMonthFromDate(start: string, selected: string): number {
  const [startYear, startMonth] = start.split("-").map(Number);
  const [year, month] = selected.split("-").map(Number);
  return (year - startYear) * 12 + month - startMonth;
}
