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

function fullDuration(months: number) {
  const years = Math.floor(months / 12);
  const remaining = months % 12;
  const parts = [];
  if (years) parts.push(`${years} ${years === 1 ? "year" : "years"}`);
  if (remaining)
    parts.push(`${remaining} ${remaining === 1 ? "month" : "months"}`);
  return parts.join(", ");
}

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
const chartViews = [
  ["balance", "Mortgage balance"],
  ["paid", "Principal & interest paid"],
  ["investments", "Investments"],
  ["all", "All balances"],
] as const;
type ChartView = (typeof chartViews)[number][0];

function ChartAmounts({ plan, minimum }: { plan: number; minimum: number }) {
  return (
    <div className="mortgage__paymentPair">
      <span>{money(plan)}</span>
      <span>{money(minimum)}</span>
    </div>
  );
}

function ChartDetails({
  point,
  previousInvestment,
  metrics,
}: {
  point: ChartPoint;
  previousInvestment?: InvestmentPoint;
  metrics: PaymentMetric[];
}) {
  const { baseline, plan, month, investment } = point;
  const planPayment = plan.month === month ? plan : emptyPayment;
  const baselinePayment = baseline.month === month ? baseline : emptyPayment;
  const minimumLabel = investment ? "Minimum + invest" : "Minimum";
  return (
    <div
      className="mortgage__paymentDetailsTable"
      tabIndex={0}
      aria-label="Scrollable payment comparison"
    >
      <table>
        <thead>
          <tr>
            <th scope="col">Payment details</th>
            {["This period", "To date"].map((label) => (
              <th scope="col" key={label}>
                {label}
                <div className="mortgage__paymentPair mortgage__paymentLabels">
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

function ChartPreview({
  point,
  previousInvestment,
  startDate,
  view,
}: {
  point: ChartPoint;
  previousInvestment?: InvestmentPoint;
  startDate: string;
  view: ChartView;
}) {
  const payment = point.plan.month === point.month ? point.plan : emptyPayment;
  const rows =
    view === "investments" && point.investment
      ? ([
          ["Investment balance", point.investment.plan],
          [
            "Deposited this period",
            point.investment.planDeposits -
              (previousInvestment?.planDeposits ?? 0),
          ],
        ] as const)
      : ([
          ["Balance remaining", point.plan.balance],
          ["Principal this period", payment.principal],
          ["Interest this period", payment.interest],
        ] as const);
  return (
    <div className="mortgage__tooltip">
      <strong>{periodLabel(point.month, startDate)}</strong>
      <dl>
        {rows.map(([label, amount]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{money(amount)}</dd>
          </div>
        ))}
      </dl>
      <small>Select this point for the full comparison</small>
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
  const [view, setView] = useState<ChartView>("balance");
  const [expanded, setExpanded] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(1);
  const dialog = useRef<HTMLDialogElement>(null);
  const paymentDialog = useRef<HTMLDialogElement>(null);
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
  const selectedPoint = points[Math.min(selectedMonth, finalMonth)];
  const activeView =
    investments || view === "balance" || view === "paid" ? view : "balance";
  const openPaymentDetails = (month: number) => {
    setSelectedMonth(month);
    paymentDialog.current?.showModal();
    setDetailsOpen(true);
  };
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
      {(investments ? chartViews : chartViews.slice(0, 2)).map(
        ([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={activeView === key}
            onClick={() => setView(key)}
          >
            {label}
          </button>
        ),
      )}
    </div>
  );
  const inspectPayment = (
    <button
      className="mortgage__textButton"
      type="button"
      aria-haspopup="dialog"
      aria-controls="mortgage-payment-dialog"
      onClick={() => openPaymentDetails(selectedPoint.month)}
    >
      Inspect a payment
    </button>
  );
  const chart = (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart
        data={points}
        margin={{ top: 12, right: 20, left: 1, bottom: 4 }}
        accessibilityLayer
        onClick={({ activeTooltipIndex }) => {
          if (activeTooltipIndex !== undefined && points[activeTooltipIndex])
            openPaymentDetails(activeTooltipIndex);
        }}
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
              <ChartPreview
                point={point}
                previousInvestment={investments?.[point.month - 1]}
                startDate={startDate}
                view={activeView}
              />
            );
          }}
        />
        <Legend wrapperStyle={{ fontSize: 13 }} />
        {(activeView === "balance" || activeView === "all") && (
          <>
            <Line
              dataKey="baselineBalance"
              name={
                activeView === "all"
                  ? "Mortgage · minimum"
                  : "Paying the minimum"
              }
              stroke="var(--mortgage-baseline)"
              strokeDasharray="6 4"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              dataKey="planBalance"
              name={activeView === "all" ? "Mortgage · your plan" : "Your plan"}
              stroke="var(--mortgage-accent)"
              strokeWidth={3}
              dot={false}
              isAnimationActive={false}
            />
          </>
        )}
        {(activeView === "investments" || activeView === "all") && (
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
        {activeView === "paid" && (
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
      {!expanded && inspectPayment}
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
        {expanded && inspectPayment}
      </dialog>
      <dialog
        id="mortgage-payment-dialog"
        className="mortgage__paymentDialog"
        ref={paymentDialog}
        aria-labelledby="mortgage-payment-dialog-title"
        onClose={() => setDetailsOpen(false)}
      >
        <div className="mortgage__sectionHead">
          <h2 id="mortgage-payment-dialog-title">Payment details</h2>
          <button
            type="button"
            className="mortgage__button"
            onClick={() => paymentDialog.current?.close()}
          >
            Close payment details
          </button>
        </div>
        {detailsOpen && (
          <>
            <label className="mortgage__field mortgage__paymentPeriod">
              <span>Period</span>
              <select
                className="browser-default"
                value={selectedPoint.month}
                onChange={(event) =>
                  setSelectedMonth(Number(event.target.value))
                }
              >
                {points.map(({ month }) => (
                  <option key={month} value={month}>
                    {periodLabel(month, startDate)}
                  </option>
                ))}
              </select>
            </label>
            <ChartDetails
              point={selectedPoint}
              previousInvestment={investments?.[selectedPoint.month - 1]}
              metrics={metrics}
            />
          </>
        )}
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
    <details className="mortgage__card mortgage__disclosure mortgage__schedule">
      <summary>View payment schedule</summary>
      <section aria-label="Payment schedule">
        <div className="mortgage__sectionHead">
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
              {rows
                .slice(currentPage * 12, currentPage * 12 + 12)
                .map((row) => (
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
    </details>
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
  const monthsSaved = before.month - after.month;
  const payoffLabel = (row: PaymentRow) =>
    startDate ? periodLabel(row.month, startDate) : fullDuration(row.month);
  const investmentAtEnd = investments?.[input.termMonths];
  const investmentDifference = investmentAtEnd
    ? investmentAtEnd.plan - investmentAtEnd.investInstead
    : 0;

  return (
    <section
      className="mortgage__card mortgage__outcome"
      aria-label="Payoff comparison"
    >
      <h2>
        {monthsSaved > 0
          ? `Pay off your mortgage ${fullDuration(monthsSaved)} sooner`
          : "Your projected payoff"}
      </h2>
      <p className="mortgage__outcomeLead">
        {interestSaved > 0 ? (
          <>
            <strong>{money(interestSaved)} less interest</strong> with{" "}
            {money(after.cumulative.extra)} in extra principal.
          </>
        ) : after.cumulative.extra > 0 ? (
          <>
            <strong>{money(after.cumulative.extra)} in extra principal</strong>{" "}
            under your plan.
          </>
        ) : (
          <>
            <strong>{money(after.cumulative.interest)}</strong> in interest with
            your current plan.
          </>
        )}
      </p>
      <dl className="mortgage__outcomeDates">
        <div>
          <dt>Your plan</dt>
          <dd>{payoffLabel(after)}</dd>
        </div>
        <div>
          <dt>Paying the minimum</dt>
          <dd>{payoffLabel(before)}</dd>
        </div>
      </dl>
      {input.targetHousingPayment !== undefined &&
        input.targetHousingPayment < minimumHousingPayment && (
          <p className="mortgage__note">
            Your monthly target is below the starting payment budget. Increase
            it to add extra principal each month.
          </p>
        )}
      <details className="mortgage__resultDetails">
        <summary>Compare total interest</summary>
        <p className="mortgage__note">
          Your plan pays {money(after.cumulative.interest)} in interest. Paying
          the minimum costs {money(before.cumulative.interest)} in interest.
        </p>
      </details>
      {investmentAtEnd && (
        <section
          className="mortgage__investmentResult"
          aria-label="Investment comparison"
        >
          <details className="mortgage__resultDetails">
            <summary>
              {investmentDifference === 0
                ? "Both plans end with the same investment balance"
                : `${investmentDifference > 0 ? "Your plan" : "Minimum + invest"} ends with ${money(Math.abs(investmentDifference))} more in investments`}
            </summary>
            <dl className="mortgage__outcomeDates">
              <div>
                <dt>Your plan</dt>
                <dd>{money(investmentAtEnd.plan)}</dd>
              </div>
              <div>
                <dt>Minimum + invest</dt>
                <dd>{money(investmentAtEnd.investInstead)}</dd>
              </div>
            </dl>
            <p className="mortgage__note">
              Projected after {fullDuration(input.termMonths)}. Both plans use
              the same budget. Minimum + invest puts extra mortgage money into
              investments, and both plans invest the freed loan payment after
              payoff.
            </p>
          </details>
        </section>
      )}
    </section>
  );
}
