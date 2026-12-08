import React, { useMemo, useRef, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  addPayments,
  compareMortgage,
  emptyPayment,
  MortgageInput,
  PaymentAmounts,
  paymentDate,
  PaymentRow,
} from "./mortgageMath";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const compactUsd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});
const paymentDateLabel = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const axisDateLabel = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "2-digit",
  timeZone: "UTC",
});
export const money = (cents: number) => usd.format(cents / 100);
const duration = (months: number) => {
  const years = Math.floor(months / 12);
  const remainder = months % 12;
  return [
    years ? `${years} yr` : "",
    remainder || !years ? `${remainder} mo` : "",
  ]
    .filter(Boolean)
    .join(" ");
};

function periodLabel(month: number, startDate: string) {
  if (month === 0)
    return startDate
      ? paymentDateLabel.format(paymentDate(startDate, 0))
      : "Loan start";
  return startDate
    ? paymentDateLabel.format(paymentDate(startDate, month))
    : `Year ${Math.ceil(month / 12)}, month ${((month - 1) % 12) + 1}`;
}

const lastPayment = (rows: PaymentRow[]) => rows[rows.length - 1];

function yearRows(rows: PaymentRow[]) {
  const years: PaymentRow[] = [];
  for (let first = 0; first < rows.length; first += 12) {
    const payments = rows.slice(first, first + 12);
    years.push({
      ...lastPayment(payments),
      ...payments.reduce(addPayments, emptyPayment),
    });
  }
  return years;
}

interface CostDisplay {
  startDate: string;
  splitEscrow: boolean;
  showEscrow: boolean;
}

interface ChartPoint {
  month: number;
  baseline: PaymentRow;
  plan: PaymentRow;
  baselineBalance: number;
  planBalance: number;
  planPrincipal: number;
  planInterest: number;
  baselineInterest: number;
  investment?: InvestmentPoint;
}

type PaymentMetric = [label: string, amount: keyof PaymentAmounts];
type InvestmentBalances = ReturnType<typeof compareMortgage>["investments"];
type InvestmentPoint = NonNullable<InvestmentBalances>[number];

function ChartAmounts({ plan, minimum }: { plan: number; minimum: number }) {
  return (
    <div className="mortgage__tooltipPair">
      <span>{money(plan)}</span>
      <span>{money(minimum)}</span>
    </div>
  );
}

function ChartDetails({
  point,
  previousInvestment,
  metrics,
  startDate,
}: {
  point: ChartPoint;
  previousInvestment?: InvestmentPoint;
  metrics: PaymentMetric[];
  startDate: string;
}) {
  const { baseline, plan, month, investment } = point;
  const planPayment = plan.month === month ? plan : emptyPayment;
  const baselinePayment = baseline.month === month ? baseline : emptyPayment;
  const minimumLabel = investment ? "Minimum + invest" : "Minimum";
  return (
    <div className="mortgage__tooltip">
      <strong>{periodLabel(month, startDate)}</strong>
      <table>
        <thead>
          <tr>
            <th scope="col">Payment details</th>
            {["This period", "To date"].map((label) => (
              <th scope="col" key={label}>
                {label}
                <div className="mortgage__tooltipPair mortgage__tooltipLabels">
                  <span>Your plan</span>
                  <span>{minimumLabel}</span>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Principal balance</th>
            <td>—</td>
            <td>
              <ChartAmounts plan={plan.balance} minimum={baseline.balance} />
            </td>
          </tr>
          {metrics.map(([label, key]) => (
            <tr key={key}>
              <th scope="row">{label}</th>
              <td>
                <ChartAmounts
                  plan={planPayment[key]}
                  minimum={baselinePayment[key]}
                />
              </td>
              <td>
                <ChartAmounts
                  plan={plan.cumulative[key]}
                  minimum={baseline.cumulative[key]}
                />
              </td>
            </tr>
          ))}
          {investment && (
            <>
              <tr>
                <th scope="row">Investment balance</th>
                <td>—</td>
                <td>
                  <ChartAmounts
                    plan={investment.plan}
                    minimum={investment.investInstead}
                  />
                </td>
              </tr>
              <tr>
                <th scope="row">Investment deposits</th>
                <td>
                  <ChartAmounts
                    plan={
                      investment.planDeposits -
                      (previousInvestment?.planDeposits ?? 0)
                    }
                    minimum={
                      investment.investInsteadDeposits -
                      (previousInvestment?.investInsteadDeposits ?? 0)
                    }
                  />
                </td>
                <td>
                  <ChartAmounts
                    plan={investment.planDeposits}
                    minimum={investment.investInsteadDeposits}
                  />
                </td>
              </tr>
            </>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function MortgageChart({
  baseline,
  plan,
  balance,
  investments,
  hasHoa,
  startDate,
  showEscrow,
  splitEscrow,
}: CostDisplay & {
  baseline: PaymentRow[];
  plan: PaymentRow[];
  balance: number;
  investments: InvestmentBalances;
  hasHoa: boolean;
}) {
  const [view, setView] = useState<"balance" | "paid">("balance");
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const points = useMemo(() => {
    const start = {
      month: 0,
      balance,
      cumulative: emptyPayment,
      ...emptyPayment,
    };
    const length = investments?.length ?? baseline.length + 1;
    return Array.from({ length }, (_, month): ChartPoint => {
      const minimum = month
        ? (baseline[month - 1] ?? lastPayment(baseline))
        : start;
      const accelerated = month
        ? (plan[month - 1] ?? lastPayment(plan))
        : start;
      return {
        month,
        baseline: minimum,
        plan: accelerated,
        baselineBalance: minimum.balance,
        planBalance: accelerated.balance,
        baselineInterest: minimum.cumulative.interest,
        planPrincipal: accelerated.cumulative.principal,
        planInterest: accelerated.cumulative.interest,
        investment: investments?.[month],
      };
    });
  }, [balance, baseline, investments, plan]);
  const finalMonth = points.length - 1;
  const tickInterval = finalMonth > 24 ? 12 : finalMonth > 6 ? 3 : 1;
  const ticks = points
    .filter(({ month }) => month % tickInterval === 0 || month === finalMonth)
    .map(({ month }) => month);
  const metrics: PaymentMetric[] = [
    ["Total payment", "total"],
    ["Principal paid", "principal"],
    ["Interest paid", "interest"],
    ["Extra principal paid", "extra"],
  ];
  if (showEscrow) metrics.push(["Escrow contributions", "escrow"]);
  if (splitEscrow) {
    metrics.push(
      ["Property tax allocation", "taxes"],
      ["Insurance allocation", "insurance"],
    );
  }
  if (hasHoa) metrics.push(["HOA paid", "hoa"]);

  const viewControls = (
    <div className="mortgage__choice" role="group" aria-label="Chart view">
      <button
        type="button"
        aria-pressed={view === "balance"}
        onClick={() => setView("balance")}
      >
        Balance
      </button>
      <button
        type="button"
        aria-pressed={view === "paid"}
        onClick={() => setView("paid")}
      >
        Principal &amp; interest paid
      </button>
    </div>
  );
  const chart = (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart
        data={points}
        margin={{ top: 12, right: 20, left: 1, bottom: 4 }}
        accessibilityLayer
      >
        <CartesianGrid vertical={false} stroke="var(--mortgage-line)" />
        <XAxis
          dataKey="month"
          ticks={ticks}
          minTickGap={42}
          stroke="var(--mortgage-muted)"
          fontSize={12}
          tickFormatter={(month: number) =>
            month === 0
              ? "Start"
              : startDate
                ? axisDateLabel.format(paymentDate(startDate, month))
                : finalMonth > 24 && month % 12 === 0
                  ? `Yr ${month / 12}`
                  : duration(month)
          }
        />
        <YAxis
          width={58}
          stroke="var(--mortgage-muted)"
          fontSize={12}
          tickFormatter={(value: number) => compactUsd.format(value / 100)}
        />
        <Tooltip
          isAnimationActive={false}
          wrapperStyle={{ zIndex: 1 }}
          content={({ active, payload }) => {
            const point: ChartPoint | undefined = payload?.[0]?.payload;
            if (!active || !point) return null;
            return (
              <ChartDetails
                point={point}
                previousInvestment={investments?.[point.month - 1]}
                metrics={metrics}
                startDate={startDate}
              />
            );
          }}
        />
        <Legend wrapperStyle={{ fontSize: 13 }} />
        {view === "balance" ? (
          <>
            <Line
              dataKey="baselineBalance"
              name="Mortgage · minimum payments"
              stroke="var(--mortgage-baseline)"
              strokeDasharray="6 4"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              dataKey="planBalance"
              name="Mortgage · your plan"
              stroke="var(--mortgage-accent)"
              strokeWidth={3}
              dot={false}
              isAnimationActive={false}
            />
            {investments && (
              <>
                <Line
                  dataKey="investment.plan"
                  name="Investments · your plan"
                  stroke="var(--mortgage-investment)"
                  strokeWidth={3}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  dataKey="investment.investInstead"
                  name="Investments · minimum + invest"
                  stroke="var(--mortgage-alternate)"
                  strokeDasharray="6 4"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </>
            )}
          </>
        ) : (
          <>
            <Line
              dataKey="planPrincipal"
              name="Principal paid · your plan"
              stroke="var(--mortgage-accent)"
              strokeWidth={3}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              dataKey="planInterest"
              name="Interest paid · your plan"
              stroke="var(--mortgage-interest)"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              dataKey="baselineInterest"
              name="Interest paid · minimum"
              stroke="var(--mortgage-baseline)"
              strokeWidth={2}
              strokeDasharray="6 4"
              dot={false}
              isAnimationActive={false}
            />
          </>
        )}
      </LineChart>
    </ResponsiveContainer>
  );

  return (
    <section
      className="mortgage__card mortgage__chartCard"
      aria-labelledby="mortgage-chart-title"
    >
      <div className="mortgage__sectionHead">
        <h2 id="mortgage-chart-title">Payoff chart</h2>
        <button
          type="button"
          className="mortgage__button"
          aria-haspopup="dialog"
          aria-controls="mortgage-chart-dialog"
          onClick={() => {
            dialog.current?.showModal();
            setExpanded(true);
          }}
        >
          Expand chart
        </button>
      </div>
      <div className="mortgage__chartView">{!expanded && viewControls}</div>
      <div className="mortgage__chart">{!expanded && chart}</div>
      <dialog
        id="mortgage-chart-dialog"
        className="mortgage__chartDialog"
        ref={dialog}
        aria-labelledby="mortgage-expanded-chart-title"
        onClose={() => setExpanded(false)}
      >
        <div className="mortgage__sectionHead">
          <h2 id="mortgage-expanded-chart-title">Expanded payoff chart</h2>
          <button
            type="button"
            className="mortgage__button"
            onClick={() => dialog.current?.close()}
          >
            Close expanded chart
          </button>
        </div>
        <div className="mortgage__chartView">{expanded && viewControls}</div>
        <div className="mortgage__chart">{expanded && chart}</div>
      </dialog>
    </section>
  );
}

export function PaymentSchedule({
  baseline,
  plan,
  startDate,
  splitEscrow,
  showEscrow,
  hasHoa,
}: CostDisplay & {
  baseline: PaymentRow[];
  plan: PaymentRow[];
  hasHoa: boolean;
}) {
  const [showBaseline, setShowBaseline] = useState(false);
  const [yearly, setYearly] = useState(false);
  const [page, setPage] = useState(0);
  const payments = showBaseline ? baseline : plan;
  const rows = yearly ? yearRows(payments) : payments;
  const pages = Math.ceil(rows.length / 12);
  const currentPage = Math.min(page, pages - 1);
  const columns: [string, keyof Omit<PaymentRow, "month" | "cumulative">][] = [
    ["Payment", "total"],
    ["Principal", "principal"],
    ["Interest", "interest"],
    ["Extra principal", "extra"],
  ];
  if (showEscrow) columns.push(["Escrow", "escrow"]);
  if (splitEscrow)
    columns.push(
      ["Tax allocation", "taxes"],
      ["Insurance allocation", "insurance"],
    );
  if (hasHoa) columns.push(["HOA", "hoa"]);
  columns.push(["Balance", "balance"]);

  return (
    <section
      className="mortgage__card"
      aria-labelledby="mortgage-schedule-title"
    >
      <div className="mortgage__sectionHead">
        <h2 id="mortgage-schedule-title">Payment schedule</h2>
        <div className="mortgage__scheduleControls">
          <select
            className="browser-default"
            aria-label="Schedule scenario"
            value={showBaseline ? "minimum" : "plan"}
            onChange={(event) => {
              setShowBaseline(event.target.value === "minimum");
              setPage(0);
            }}
          >
            <option value="plan">Your payment plan</option>
            <option value="minimum">Minimum payment</option>
          </select>
          <select
            className="browser-default"
            aria-label="Schedule interval"
            value={yearly ? "year" : "month"}
            onChange={(event) => {
              setYearly(event.target.value === "year");
              setPage(0);
            }}
          >
            <option value="month">Monthly</option>
            <option value="year">Yearly</option>
          </select>
        </div>
      </div>
      {(splitEscrow || !showBaseline) && (
        <p className="mortgage__note">
          {showBaseline ? "" : "Extra principal is included in principal. "}
          {splitEscrow
            ? "Tax and insurance allocations are included in escrow."
            : ""}
        </p>
      )}
      <div
        className="mortgage__tableScroll"
        tabIndex={0}
        aria-label="Scrollable amortization schedule"
      >
        <table className="mortgage__table">
          <thead>
            <tr>
              <th scope="col">{yearly ? "Through" : "Period"}</th>
              {columns.map(([label]) => (
                <th key={label} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(currentPage * 12, currentPage * 12 + 12).map((row) => (
              <tr key={row.month}>
                <th scope="row">{periodLabel(row.month, startDate)}</th>
                {columns.map(([label, key]) => (
                  <td key={label}>{money(row[key])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="mortgage__pagination">
          <button
            type="button"
            className="mortgage__button"
            disabled={currentPage === 0}
            onClick={() => setPage(currentPage - 1)}
          >
            Previous
          </button>
          <span aria-live="polite">
            Page {currentPage + 1} of {pages}
          </span>
          <button
            type="button"
            className="mortgage__button"
            disabled={currentPage + 1 === pages}
            onClick={() => setPage(currentPage + 1)}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}

export default function MortgageResults({
  comparison,
  input,
  startDate,
}: {
  comparison: ReturnType<typeof compareMortgage>;
  input: MortgageInput;
  startDate: string;
}) {
  const { baseline, plan, minimumHousingPayment, investments } = comparison;
  const before = lastPayment(baseline);
  const after = lastPayment(plan);
  const interestSaved = before.cumulative.interest - after.cumulative.interest;
  const investmentAtEnd = investments?.[input.termMonths];
  const investmentDifference = investmentAtEnd
    ? investmentAtEnd.plan - investmentAtEnd.investInstead
    : 0;

  return (
    <>
      <section className="mortgage__card" aria-labelledby="mortgage-comparison">
        <h2 id="mortgage-comparison">Payoff comparison</h2>
        <dl className="mortgage__metrics">
          <div>
            <dt>Minimum payoff</dt>
            <dd>
              {startDate
                ? periodLabel(before.month, startDate)
                : duration(before.month)}
            </dd>
          </div>
          <div>
            <dt>Your plan payoff</dt>
            <dd>
              {startDate
                ? periodLabel(after.month, startDate)
                : duration(after.month)}
            </dd>
          </div>
          <div>
            <dt>Time saved</dt>
            <dd>{duration(before.month - after.month)}</dd>
          </div>
          <div>
            <dt>Interest saved</dt>
            <dd>{money(interestSaved)}</dd>
          </div>
          <div>
            <dt>Extra principal paid</dt>
            <dd>{money(after.cumulative.extra)}</dd>
          </div>
        </dl>
        <p className="mortgage__note">
          Minimum-payment interest totals {money(before.cumulative.interest)}.
          Your plan pays {money(after.cumulative.interest)} in interest.
        </p>
        {input.targetHousingPayment !== undefined && (
          <p className="mortgage__note">
            {input.targetHousingPayment < minimumHousingPayment
              ? "Your monthly target is below the starting budget for the loan and housing costs. It contributes no monthly extra principal."
              : "If projected housing costs exceed your target, the required payment continues and the monthly extra falls to zero."}
          </p>
        )}
      </section>
      {investmentAtEnd && (
        <section
          className="mortgage__card"
          aria-labelledby="mortgage-investment-results"
        >
          <h2 id="mortgage-investment-results">Investment comparison</h2>
          <dl className="mortgage__metrics">
            <div>
              <dt>Your plan · investment balance</dt>
              <dd>{money(investmentAtEnd.plan)}</dd>
            </div>
            <div>
              <dt>Minimum + invest · investment balance</dt>
              <dd>{money(investmentAtEnd.investInstead)}</dd>
            </div>
            <div>
              <dt>
                {investmentDifference === 0
                  ? "Difference"
                  : investmentDifference > 0
                    ? "More with your plan"
                    : "More with minimum + invest"}
              </dt>
              <dd>{money(Math.abs(investmentDifference))}</dd>
            </div>
          </dl>
          <p className="mortgage__note">
            Balances are shown at the end of the {duration(input.termMonths)}{" "}
            loan term. Both scenarios use the same budget and include the
            deposits you direct to investments. The minimum-payment scenario
            invests any extra you set aside for the mortgage. After payoff, each
            scenario invests the freed loan payment.
          </p>
        </section>
      )}
    </>
  );
}
