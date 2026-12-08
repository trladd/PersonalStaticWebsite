import React, { useMemo, useRef, useState } from "react";
import {
  ExtraDraft,
  extraPaymentMonth,
  initialScenarios,
  MortgageForm,
  readMortgageForm,
  scenarioGroups,
  scenarioLabels,
} from "./mortgageForm";
import {
  Cadence,
  compareMortgage,
  MAX_TERM_MONTHS,
  paymentDate,
  paymentMonthFromDate,
} from "./mortgageMath";
import MortgageResults, {
  money,
  MortgageChart,
  PaymentSchedule,
} from "./MortgageResults";
import "./MortgagePayoff.css";

function NumberField({
  label,
  value,
  onChange,
  placeholder,
  integer = false,
  min = 0,
  max,
  describedBy,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  integer?: boolean;
  min?: number;
  max?: number;
  describedBy?: string;
}) {
  return (
    <label className="mortgage__field">
      <span>{label}</span>
      <input
        type="number"
        aria-describedby={describedBy}
        inputMode={integer ? "numeric" : "decimal"}
        min={min}
        max={max}
        step={integer ? "1" : "any"}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function DateField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: string;
  min: string;
  max: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="mortgage__field">
      <span>{label}</span>
      <input
        type="date"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function CadenceField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Cadence;
  onChange: (value: Cadence) => void;
}) {
  return (
    <label className="mortgage__field">
      <span>{label}</span>
      <select
        className="browser-default"
        value={value}
        onChange={(event) => onChange(Number(event.target.value) as Cadence)}
      >
        <option value={1}>Monthly</option>
        <option value={3}>Quarterly</option>
        <option value={6}>Every six months</option>
        <option value={12}>Yearly</option>
      </select>
    </label>
  );
}

function ExtraPaymentFields({
  extra,
  index,
  startDate,
  onChange,
  onRemove,
}: {
  extra: ExtraDraft;
  index: number;
  startDate: string;
  onChange: (draft: Partial<ExtraDraft>) => void;
  onRemove: () => void;
}) {
  const paymentMonth = extraPaymentMonth(extra);
  const date =
    startDate && paymentMonth >= 1 && paymentMonth <= MAX_TERM_MONTHS
      ? paymentDate(startDate, paymentMonth, extra.calendarDay)
          .toISOString()
          .slice(0, 10)
      : "";

  return (
    <fieldset className="mortgage__extra">
      <legend>Extra payment {index + 1}</legend>
      <div className="mortgage__fields">
        <NumberField
          label="Amount ($)"
          value={extra.amount}
          onChange={(amount) => onChange({ amount })}
        />
        <label className="mortgage__field">
          <span>Apply to</span>
          <select
            className="browser-default"
            value={extra.destination}
            onChange={(event) =>
              onChange({
                destination: event.target.value as ExtraDraft["destination"],
              })
            }
          >
            <option value="mortgage">Mortgage principal</option>
            <option value="investment">Investment account</option>
          </select>
        </label>
        {startDate ? (
          <DateField
            label="Payment date"
            min={paymentDate(startDate, 1, 1).toISOString().slice(0, 10)}
            max={paymentDate(startDate, MAX_TERM_MONTHS, 31)
              .toISOString()
              .slice(0, 10)}
            value={date}
            onChange={(selected) => {
              const offset = paymentMonthFromDate(startDate, selected);
              onChange(
                offset >= 1 && offset <= MAX_TERM_MONTHS
                  ? {
                      year: String(Math.ceil(offset / 12)),
                      month: String(((offset - 1) % 12) + 1),
                      calendarDay: Number(selected.slice(-2)),
                    }
                  : { year: "", month: "", calendarDay: undefined },
              );
            }}
          />
        ) : (
          <>
            <NumberField
              label="Year"
              integer
              max={50}
              value={extra.year}
              onChange={(year) => onChange({ year })}
            />
            <NumberField
              label="Month of year"
              integer
              max={12}
              value={extra.month}
              onChange={(month) => onChange({ month })}
            />
          </>
        )}
        <NumberField
          label="Repeat every (months)"
          integer
          max={600}
          placeholder="One-time"
          value={extra.interval}
          onChange={(interval) => onChange({ interval })}
        />
      </div>
      <button
        type="button"
        className="mortgage__textButton"
        onClick={onRemove}
        aria-label={`Remove extra payment ${index + 1}`}
      >
        Remove
      </button>
    </fieldset>
  );
}

type Scenario = keyof typeof initialScenarios;
type NumberKey = {
  [Key in keyof MortgageForm]: MortgageForm[Key] extends string ? Key : never;
}[keyof MortgageForm];

function describeDifference(amount: number, reference: number, label: string) {
  const difference = amount - reference;
  if (difference === 0) return `Matches ${label}`;
  return `${money(Math.abs(difference))} ${difference > 0 ? "above" : "below"} ${label}`;
}

export default function MortgagePayoff() {
  const [scenario, setScenario] = useState<Scenario>("custom");
  const [scenarios, setScenarios] = useState(initialScenarios);
  const nextExtraId = useRef(100);
  const form = scenarios[scenario];
  const initialForm = initialScenarios[scenario];
  const parsed = useMemo(() => readMortgageForm(form), [form]);
  const input = parsed.input;
  const comparison = useMemo(() => input && compareMortgage(input), [input]);
  const minimumMonthlyPayment = comparison
    ? comparison.minimumPayment + comparison.firstMonth.escrow
    : undefined;
  const target = input?.targetHousingPayment;
  const showDifference =
    target !== undefined && minimumMonthlyPayment !== undefined;
  const startDate =
    form.useDates &&
    /^\d{4}-\d{2}-\d{2}$/.test(form.startDate) &&
    form.startDate >= "1900-01-01" &&
    form.startDate <= "2199-12-31"
      ? form.startDate
      : "";
  const costDisplay = {
    startDate,
    splitEscrow: form.escrowMode === "breakdown",
    showEscrow: form.escrowMode !== "none",
    hasHoa: Boolean(input?.costs.hoaAmount),
  };
  const update = (patch: Partial<MortgageForm>) =>
    setScenarios((current) => ({
      ...current,
      [scenario]: { ...current[scenario], ...patch },
    }));
  const number = (
    key: NumberKey,
    label: string,
    options?: {
      placeholder?: string;
      integer?: boolean;
      min?: number;
      max?: number;
      describedBy?: string;
    },
  ) => (
    <NumberField
      label={label}
      value={form[key]}
      onChange={(value) => update({ [key]: value })}
      {...options}
    />
  );

  return (
    <main className="mortgage">
      <header className="mortgage__header">
        <h1>Mortgage Payoff Calculator</h1>
        <p>
          See how extra payments change your payoff date and total interest.
        </p>
      </header>

      <div className="mortgage__workspace">
        <div className="mortgage__inputs">
          <section className="mortgage__card" aria-labelledby="mortgage-inputs">
            <h2 id="mortgage-inputs">Your loan</h2>
            <label className="mortgage__field mortgage__example">
              <span>Try an example</span>
              <select
                className="browser-default"
                value={scenario}
                onChange={(event) =>
                  setScenario(event.target.value as Scenario)
                }
              >
                <option value="custom">{scenarioLabels.custom}</option>
                {scenarioGroups.map(({ label, keys }) => (
                  <optgroup key={label} label={label}>
                    {keys.map((key) => (
                      <option key={key} value={key}>
                        {scenarioLabels[key]}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <div className="mortgage__fields mortgage__loanFields">
              {number("balance", "Starting loan balance ($)", {
                placeholder: "450,000",
              })}
              {number("rate", "Annual interest rate (%)", {
                placeholder: "6",
                max: 30,
              })}
              {number("years", "Term years", { integer: true, max: 50 })}
              {number("months", "Plus months", { integer: true, max: 11 })}
            </div>
          </section>
          <section
            className="mortgage__card"
            aria-labelledby="mortgage-plan-title"
          >
            <h2 id="mortgage-plan-title">Your payment plan</h2>
            <div className="mortgage__target">
              <div className="mortgage__minimum">
                <span>Current monthly minimum</span>
                <strong>
                  {minimumMonthlyPayment === undefined
                    ? "—"
                    : money(minimumMonthlyPayment)}
                </strong>
                {comparison && comparison.hoaReserve > 0 && (
                  <small>
                    {money(comparison.minimumHousingPayment)} monthly budget
                    with HOA
                  </small>
                )}
              </div>
              <div>
                {number("target", "Monthly amount you’d pay instead ($)", {
                  placeholder: "Optional",
                  describedBy: showDifference
                    ? "mortgage-target-difference"
                    : undefined,
                })}
                <div
                  className="mortgage__difference"
                  id="mortgage-target-difference"
                  aria-live="polite"
                >
                  {showDifference && (
                    <>
                      <strong>
                        {describeDifference(
                          target,
                          minimumMonthlyPayment,
                          "the monthly minimum",
                        )}
                      </strong>
                      {comparison && comparison.hoaReserve > 0 && (
                        <small>
                          {describeDifference(
                            target,
                            comparison.minimumHousingPayment,
                            "the monthly budget with HOA",
                          )}
                        </small>
                      )}
                    </>
                  )}
                </div>
              </div>
              <p>
                Any budget left after principal, interest, escrow, and the HOA
                reserve goes toward extra principal.
              </p>
            </div>

            <div className="mortgage__advanced">
              <details key={scenario} open={initialForm.extras.length > 0}>
                <summary>
                  Extra payments
                  {form.extras.length > 0 ? ` (${form.extras.length})` : ""}
                </summary>
                <div className="mortgage__detailBody">
                  <p>
                    Leave the repeat interval blank for a one-time payment.
                    {startDate &&
                      " Calendar dates apply to the scheduled payment in the selected month."}
                  </p>
                  {!form.includeInvestment &&
                    form.extras.some(
                      (extra) => extra.destination === "investment",
                    ) && (
                      <p>
                        Investment payments are paused while the investment
                        comparison is off.
                      </p>
                    )}
                  {form.extras.map((extra, index) => (
                    <ExtraPaymentFields
                      key={extra.id}
                      extra={extra}
                      index={index}
                      startDate={startDate}
                      onChange={(patch) =>
                        update({
                          ...(patch.destination === "investment"
                            ? { includeInvestment: true }
                            : {}),
                          extras: form.extras.map((item) =>
                            item.id === extra.id ? { ...item, ...patch } : item,
                          ),
                        })
                      }
                      onRemove={() =>
                        update({
                          extras: form.extras.filter(
                            (item) => item.id !== extra.id,
                          ),
                        })
                      }
                    />
                  ))}
                  <button
                    type="button"
                    className="mortgage__button"
                    onClick={() =>
                      update({
                        extras: [
                          ...form.extras,
                          {
                            id: nextExtraId.current++,
                            amount: "",
                            year: "1",
                            month: "1",
                            interval: "",
                            destination: "mortgage",
                          },
                        ],
                      })
                    }
                  >
                    Add extra payment
                  </button>
                </div>
              </details>
              <details
                key={`invest-${scenario}`}
                open={form.includeInvestment || undefined}
              >
                <summary>Stock market comparison</summary>
                <div className="mortgage__detailBody">
                  <label className="mortgage__check">
                    <input
                      type="checkbox"
                      checked={form.includeInvestment}
                      onChange={(event) =>
                        update({ includeInvestment: event.target.checked })
                      }
                    />
                    <span>Include an investment account</span>
                  </label>
                  {form.includeInvestment && (
                    <>
                      <div className="mortgage__fields">
                        {number("marketReturn", "Assumed annual return (%)", {
                          min: -99,
                          max: 25,
                        })}
                        {number(
                          "investmentBalance",
                          "Starting investment balance ($)",
                          { placeholder: "0" },
                        )}
                        {number(
                          "investmentContribution",
                          "Contribution per period ($)",
                          { placeholder: "Optional" },
                        )}
                        <CadenceField
                          label="Contribution frequency"
                          value={form.investmentEvery}
                          onChange={(investmentEvery) =>
                            update({ investmentEvery })
                          }
                        />
                      </div>
                      <p>
                        10% approximates the historical annualized return of the
                        S&amp;P 500 with dividends reinvested. The projection
                        assumes a steady return before inflation, taxes, and
                        fees.{" "}
                        <a href="https://pages.stern.nyu.edu/adamodar/New_Home_Page/datafile/histretSP.htm">
                          Historical returns
                        </a>
                      </p>
                    </>
                  )}
                </div>
              </details>
            </div>
          </section>
          <details
            className="mortgage__card mortgage__disclosure mortgage__options"
            key={scenario}
            open={
              initialForm.useDates ||
              initialForm.escrowMode !== "none" ||
              Boolean(initialForm.hoa) ||
              undefined
            }
          >
            <summary>Optional costs and dates</summary>
            <div className="mortgage__advanced">
              <details>
                <summary>Escrow</summary>
                <div className="mortgage__detailBody">
                  <div className="mortgage__fields">
                    <label className="mortgage__field">
                      <span>Escrow</span>
                      <select
                        className="browser-default"
                        value={form.escrowMode}
                        onChange={(event) =>
                          update({
                            escrowMode: event.target
                              .value as MortgageForm["escrowMode"],
                          })
                        }
                      >
                        <option value="none">No escrow estimate</option>
                        <option value="combined">One monthly estimate</option>
                        <option value="breakdown">
                          Break down taxes and insurance
                        </option>
                      </select>
                    </label>
                    {form.escrowMode === "combined" ? (
                      <>
                        {number("escrow", "Monthly escrow ($)")}
                        {number("escrowGrowth", "Annual escrow increase (%)", {
                          placeholder: "0",
                          max: 20,
                        })}
                      </>
                    ) : null}
                    {form.escrowMode === "breakdown" ? (
                      <>
                        {number("taxes", "Annual property taxes ($)")}
                        {number("insurance", "Annual homeowners insurance ($)")}
                        {number("taxGrowth", "Annual tax increase (%)", {
                          placeholder: "0",
                          max: 20,
                        })}
                        {number(
                          "insuranceGrowth",
                          "Annual insurance increase (%)",
                          { placeholder: "0", max: 20 },
                        )}
                      </>
                    ) : null}
                  </div>
                  <p>
                    Projected increases start in year two. Use 0% to keep a cost
                    flat.
                  </p>
                </div>
              </details>
              <details>
                <summary>HOA dues</summary>
                <div className="mortgage__detailBody">
                  <div className="mortgage__fields">
                    {number("hoa", "HOA dues per bill ($)", {
                      placeholder: "Optional",
                    })}
                    <CadenceField
                      label="HOA billing frequency"
                      value={form.hoaEvery}
                      onChange={(hoaEvery) => update({ hoaEvery })}
                    />
                  </div>
                  <p>
                    Dues appear in the schedule when billed, starting at the end
                    of the first billing period. The monthly budget sets aside a
                    share each month.
                  </p>
                </div>
              </details>
              <details>
                <summary>Dates and existing loan</summary>
                <div className="mortgage__detailBody mortgage__fields">
                  <label className="mortgage__check">
                    <input
                      type="checkbox"
                      checked={form.useDates}
                      onChange={(event) =>
                        update({ useDates: event.target.checked })
                      }
                    />
                    <span>Use calendar dates</span>
                  </label>
                  {form.useDates ? (
                    <DateField
                      label="Loan start date"
                      min="1900-01-01"
                      max="2199-12-31"
                      value={form.startDate}
                      onChange={(startDate) => update({ startDate })}
                    />
                  ) : null}
                  {number(
                    "contractualPayment",
                    "Current required principal & interest ($)",
                    { placeholder: "Optional" },
                  )}
                  <p>
                    To model a loan you already have, enter today’s balance and
                    remaining term. For calendar dates, the first payment is
                    modeled one month after the start date.
                  </p>
                </div>
              </details>
            </div>
          </details>
        </div>

        {input && comparison ? (
          <div className="mortgage__results">
            <MortgageResults
              comparison={comparison}
              input={input}
              startDate={startDate}
            />
            <MortgageChart
              baseline={comparison.baseline}
              plan={comparison.plan}
              balance={input.balance}
              investments={comparison.investments}
              {...costDisplay}
            />
          </div>
        ) : (
          <section
            className="mortgage__results mortgage__chartPending"
            aria-labelledby="mortgage-chart-title"
          >
            <h2 id="mortgage-chart-title">Payoff chart</h2>
            <p className="mortgage__empty" role="status">
              {parsed.error}
            </p>
          </section>
        )}
      </div>
      {comparison && (
        <PaymentSchedule
          baseline={comparison.baseline}
          plan={comparison.plan}
          {...costDisplay}
        />
      )}
      <p className="mortgage__note">
        Estimates assume a fixed-rate loan and monthly payments. Extra mortgage
        payments are applied to principal after that month’s regular payment.
        Property costs are shown through payoff and may continue afterward. The
        estimate excludes mortgage insurance and lender fees.
      </p>
    </main>
  );
}
