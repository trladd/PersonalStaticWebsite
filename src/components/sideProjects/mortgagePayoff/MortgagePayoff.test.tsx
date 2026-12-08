import {
  createEvent,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";
import MortgagePayoff from "./MortgagePayoff";
import { scenarioLabels } from "./mortgageForm";

jest.mock("recharts", () => {
  const { cloneElement } = jest.requireActual<typeof import("react")>("react");
  return {
    ...jest.requireActual("recharts"),
    ResponsiveContainer: ({ children }: { children: ReactElement }) =>
      cloneElement(children, { width: 700, height: 350 }),
  };
});

interface PresetEdit {
  field: string;
  values: [initial: string, edited: string];
  results: [initial: string, edited: string];
  extraPayment?: number;
  accountBalance?: boolean;
}

const monthlyTarget = "Monthly amount you’d pay instead ($)";
const annualReturn = "Assumed annual return (%)";

const presetEdits: Record<
  Exclude<keyof typeof scenarioLabels, "custom">,
  PresetEdit
> = {
  lumpSum: {
    field: "Amount ($)",
    extraPayment: 2,
    values: ["40000", "60000"],
    results: ["$331,844.79 less interest", "$349,089.28 less interest"],
  },
  recurring: {
    field: "Repeat every (months)",
    extraPayment: 1,
    values: ["6", "12"],
    results: ["$249,818.48 less interest", "$171,436.76 less interest"],
  },
  investWindfall: {
    field: "Amount ($)",
    extraPayment: 1,
    values: ["100000", "80000"],
    results: ["$1,586,311.99", "$1,269,050.13"],
    accountBalance: true,
  },
  splitWindfalls: {
    field: "Payment date",
    extraPayment: 1,
    values: ["2027-07-01", "2027-10-15"],
    results: ["Jul 1, 2054", "Aug 1, 2054"],
  },
  risingCosts: {
    field: "HOA dues per bill ($)",
    values: ["1200", "1800"],
    results: ["$13,664.17 less interest", "$7,147.18 less interest"],
  },
  lowRate: {
    field: "Contribution frequency",
    values: ["3", "1"],
    results: ["$836,041.70", "$1,617,872.57"],
    accountBalance: true,
  },
  highRate: {
    field: annualReturn,
    values: ["4", "10"],
    results: [
      "Your plan ends with $132,484.95 more in investments",
      "Minimum + invest ends with $87,004.96 more in investments",
    ],
  },
  roundUp: {
    field: monthlyTarget,
    values: ["2000", "2150"],
    results: ["$91,612.42 less interest", "$131,841.93 less interest"],
  },
  annualExtra: {
    field: "Amount ($)",
    extraPayment: 1,
    values: ["1798.65", "1000"],
    results: ["$70,923.62 less interest", "$43,986.39 less interest"],
  },
  retirement: {
    field: monthlyTarget,
    values: ["1900", "1650"],
    results: ["Jan 31, 2037", "Jan 31, 2039"],
  },
  splitMonthly: {
    field: "Contribution per period ($)",
    values: ["250", "400"],
    results: ["$552,043.64", "$727,461.53"],
    accountBalance: true,
  },
  flatMarket: {
    field: annualReturn,
    values: ["0", "9"],
    results: [
      "Your plan ends with $120,039.90 more in investments",
      "Minimum + invest ends with $167,730.06 more in investments",
    ],
  },
};

test("offers every preset exactly once in the example menu", () => {
  render(<MortgagePayoff />);
  const menu = screen.getByRole<HTMLSelectElement>("combobox", {
    name: "Try an example",
  });
  expect(menu).toHaveValue("custom");
  expect(Array.from(menu.options, ({ value }) => value).sort()).toEqual(
    Object.keys(scenarioLabels).sort(),
  );
});

test.each(Object.entries(presetEdits))(
  "%s recalculates after an edit and keeps its draft",
  (preset, edit) => {
    render(<MortgagePayoff />);
    const menu = screen.getByLabelText("Try an example");
    const select = (value: string) =>
      fireEvent.change(menu, { target: { value } });
    const getField = () => {
      const scope = edit.extraPayment
        ? within(
            screen.getByRole("group", {
              name: `Extra payment ${edit.extraPayment}`,
            }),
          )
        : screen;
      return scope.getByLabelText<HTMLInputElement | HTMLSelectElement>(
        edit.field,
      );
    };
    const expectResult = (value: string) => {
      const result = within(
        screen.getByRole("region", { name: "Payoff comparison" }),
      );
      if (edit.accountBalance) {
        const details = result
          .getByRole("region", { name: "Investment comparison" })
          .querySelector("details")!;
        if (!details.open) fireEvent.click(details.querySelector("summary")!);
      }
      expect(result.getAllByText(value)[0]).toBeVisible();
      expect(
        screen.getByRole("region", { name: "Payoff chart" }),
      ).toBeVisible();
    };

    select(preset);
    expect(getField().value).toBe(edit.values[0]);
    if (preset === "roundUp") {
      expect(
        screen.getByText("Extra payments").closest("details"),
      ).not.toHaveAttribute("open");
    }
    expectResult(edit.results[0]);
    fireEvent.change(getField(), { target: { value: edit.values[1] } });
    expect(getField().value).toBe(edit.values[1]);
    expectResult(edit.results[1]);

    select("custom");
    expect(screen.getByLabelText("Starting loan balance ($)")).toHaveValue(
      null,
    );
    expect(
      screen.queryByRole("region", { name: "Payoff comparison" }),
    ).not.toBeInTheDocument();
    select(preset);
    expect(getField().value).toBe(edit.values[1]);
    expectResult(edit.results[1]);
  },
);

test("compares a user's payment and preserves their inputs while previewing an example", () => {
  render(<MortgagePayoff />);

  expect(
    screen.queryByRole("region", { name: "Payoff comparison" }),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Starting loan balance ($)"), {
    target: { value: "300000" },
  });
  fireEvent.change(screen.getByLabelText("Annual interest rate (%)"), {
    target: { value: "6" },
  });
  expect(
    within(screen.getByRole("region", { name: "Your payment plan" })).getByText(
      "$1,798.65",
    ),
  ).toBeInTheDocument();
  const target = screen.getByLabelText("Monthly amount you’d pay instead ($)");
  expect(target).not.toHaveAccessibleDescription();
  fireEvent.change(target, { target: { value: "1700" } });
  expect(target).toHaveAccessibleDescription(
    "$98.65 below the monthly minimum",
  );
  fireEvent.change(target, { target: { value: "1798.65" } });
  expect(target).toHaveAccessibleDescription("Matches the monthly minimum");
  fireEvent.change(target, { target: { value: "2000" } });
  expect(target).toHaveAccessibleDescription(
    "$201.35 above the monthly minimum",
  );

  fireEvent.click(screen.getByText("View payment schedule"));
  const schedule = screen.getByRole("region", { name: "Payment schedule" });
  const firstPayment = within(schedule).getByRole("row", {
    name: /Year 1, month 1\b/,
  });
  expect(within(firstPayment).getByText("$2,000.00")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Schedule scenario"), {
    target: { value: "minimum" },
  });
  expect(within(schedule).getAllByText("$1,798.65").length).toBeGreaterThan(0);

  const examples = screen.getByLabelText("Try an example");
  fireEvent.change(examples, { target: { value: "lumpSum" } });
  const amounts = screen.getAllByLabelText("Amount ($)");
  expect(amounts[0]).toHaveValue(100000);
  expect(amounts[1]).toHaveValue(40000);
  const outcome = within(
    screen.getByRole("region", { name: "Payoff comparison" }),
  );
  expect(
    outcome.getByRole("heading", {
      name: "Pay off your mortgage 14 years, 6 months sooner",
    }),
  ).toBeVisible();
  expect(outcome.getByText("$331,844.79 less interest")).toBeVisible();
  expect(
    screen.getByLabelText("Include an investment account"),
  ).not.toBeChecked();
  expect(
    screen.queryByRole("region", { name: "Investment comparison" }),
  ).not.toBeInTheDocument();
  fireEvent.change(examples, { target: { value: "custom" } });
  expect(screen.getByLabelText("Starting loan balance ($)")).toHaveValue(
    300000,
  );
  expect(
    screen.getByLabelText("Monthly amount you’d pay instead ($)"),
  ).toHaveValue(2000);
});

test("keeps HOA separate from escrow and routes an extra payment to investments", () => {
  render(<MortgagePayoff />);
  fireEvent.change(screen.getByLabelText("Starting loan balance ($)"), {
    target: { value: "1200" },
  });
  fireEvent.change(screen.getByLabelText("Annual interest rate (%)"), {
    target: { value: "0" },
  });
  fireEvent.change(screen.getByLabelText("Term years"), {
    target: { value: "1" },
  });

  fireEvent.click(screen.getByText("Optional costs and dates"));
  fireEvent.click(screen.getByText("HOA dues"));
  const frequency = screen.getByLabelText("HOA billing frequency");
  const dues = screen.getByLabelText("HOA dues per bill ($)");
  expect(frequency).toHaveValue("12");
  expect(dues).toHaveValue(null);
  fireEvent.change(dues, { target: { value: "120" } });
  expect(
    screen.getByText("$110.00 monthly budget with HOA"),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByText("View payment schedule"));
  const schedule = within(
    screen.getByRole("region", { name: "Payment schedule" }),
  );
  expect(
    schedule.getByRole("columnheader", { name: "HOA" }),
  ).toBeInTheDocument();
  expect(
    schedule.queryByRole("columnheader", { name: "Escrow" }),
  ).not.toBeInTheDocument();
  expect(
    within(schedule.getByRole("row", { name: /Year 1, month 12\b/ })).getByText(
      "$120.00",
    ),
  ).toBeInTheDocument();

  fireEvent.click(screen.getByText("Extra payments"));
  fireEvent.click(screen.getByRole("button", { name: "Add extra payment" }));
  fireEvent.change(screen.getByLabelText("Apply to"), {
    target: { value: "investment" },
  });
  fireEvent.change(screen.getByLabelText("Assumed annual return (%)"), {
    target: { value: "0" },
  });
  fireEvent.change(screen.getByLabelText("Amount ($)"), {
    target: { value: "250" },
  });

  const result = within(
    screen.getByRole("region", { name: "Investment comparison" }),
  );
  fireEvent.click(
    result.getByText("Both plans end with the same investment balance"),
  );
  expect(result.getAllByText("$250.00")).toHaveLength(2);
  expect(
    within(
      screen.getByRole("region", { name: "Payoff comparison" }),
    ).getAllByText("1 year"),
  ).toHaveLength(2);
});

test("uses the loan date picker for extra payments and keeps the selected loan month", () => {
  render(<MortgagePayoff />);
  fireEvent.change(screen.getByLabelText("Try an example"), {
    target: { value: "splitWindfalls" },
  });
  const loanDate = screen.getByLabelText("Loan start date");
  fireEvent.change(loanDate, { target: { value: "2027-01-31" } });
  const firstExtra = within(
    screen.getByRole("group", { name: "Extra payment 1" }),
  );
  const extraDate = firstExtra.getByLabelText("Payment date");
  expect(extraDate).toHaveAttribute("type", loanDate.getAttribute("type"));
  expect(extraDate).toHaveAttribute("min", "2027-02-01");
  expect(extraDate).toHaveValue("2027-07-31");
  fireEvent.change(extraDate, { target: { value: "2027-02-10" } });
  expect(extraDate).toHaveValue("2027-02-10");
  fireEvent.click(screen.getByText("View payment schedule"));
  const schedule = within(
    screen.getByRole("region", { name: "Payment schedule" }),
  );
  const february = within(schedule.getByRole("row", { name: /^Feb 28, 2027/ }));
  expect(february.getByText("$15,000.00")).toBeInTheDocument();

  const calendarMode = screen.getByLabelText("Use calendar dates");
  fireEvent.click(calendarMode);
  expect(firstExtra.getByLabelText("Month of year")).toHaveValue(1);
  fireEvent.click(calendarMode);
  expect(firstExtra.getByLabelText("Payment date")).toHaveValue("2027-02-10");
});

test("prefills forecast increases for combined or itemized escrow", () => {
  render(<MortgagePayoff />);
  const mode = screen.getByLabelText("Escrow");
  fireEvent.change(mode, { target: { value: "combined" } });
  expect(screen.getByLabelText("Annual escrow increase (%)")).toHaveValue(5);
  fireEvent.change(mode, { target: { value: "breakdown" } });
  expect(screen.getByLabelText("Annual tax increase (%)")).toHaveValue(4);
  expect(screen.getByLabelText("Annual insurance increase (%)")).toHaveValue(6);
});

function pointAt(
  container: HTMLElement,
  x: number,
  action: "hover" | "click" = "hover",
) {
  const plot = container.querySelector(".recharts-wrapper")!;
  const event =
    action === "click" ? createEvent.click(plot) : createEvent.mouseOver(plot);
  Object.defineProperties(event, {
    pageX: { value: x },
    pageY: { value: 150 },
  });
  fireEvent(plot, event);
}

function enableDialog(container: HTMLElement, id: string) {
  const dialog = container.querySelector<HTMLDialogElement>(`#${id}`)!;
  dialog.showModal = () => {
    dialog.open = true;
  };
  dialog.close = () => {
    dialog.open = false;
    fireEvent(dialog, new Event("close"));
  };
  return dialog;
}

test("defaults to the mortgage chart and offers investment and combined views", () => {
  const { container } = render(<MortgagePayoff />);
  fireEvent.change(screen.getByLabelText("Try an example"), {
    target: { value: "risingCosts" },
  });
  expect(
    screen.getByLabelText("Monthly amount you’d pay instead ($)"),
  ).toHaveAccessibleDescription(
    "$250.00 above the monthly minimum $150.00 above the monthly budget with HOA",
  );
  const chart = within(screen.getByRole("region", { name: "Payoff chart" }));
  expect(container.querySelectorAll(".recharts-line-curve[d]")).toHaveLength(2);
  expect(chart.queryByText("Investments · your plan")).not.toBeInTheDocument();
  fireEvent.click(
    chart.getByRole("button", { name: "Investments", exact: true }),
  );
  expect(chart.getByText("Investments · your plan")).toBeInTheDocument();
  expect(chart.getByText("Investments · minimum + invest")).toBeInTheDocument();
  expect(container.querySelectorAll(".recharts-line-curve[d]")).toHaveLength(2);
  pointAt(container, 350);
  expect(chart.getByText("Deposited this period")).toBeVisible();
  fireEvent.click(chart.getByRole("button", { name: "All balances" }));
  expect(container.querySelectorAll(".recharts-line-curve[d]")).toHaveLength(4);
  enableDialog(container, "mortgage-payment-dialog");
  fireEvent.click(chart.getByRole("button", { name: "Inspect a payment" }));
  const details = within(
    screen.getByRole("dialog", { name: "Payment details" }),
  );
  expect(
    details.getByRole("rowheader", { name: "Investment balance" }),
  ).toBeVisible();
  expect(
    details.getByRole("rowheader", { name: "Investment deposits" }),
  ).toBeVisible();
  expect(details.getByRole("rowheader", { name: "HOA paid" })).toBeVisible();
});

test("shows a quick preview and opens period and cumulative details for the selected point", () => {
  const { container } = render(<MortgagePayoff />);
  fireEvent.change(screen.getByLabelText("Starting loan balance ($)"), {
    target: { value: "1200" },
  });
  fireEvent.change(screen.getByLabelText("Annual interest rate (%)"), {
    target: { value: "0" },
  });
  fireEvent.change(screen.getByLabelText("Term years"), {
    target: { value: "1" },
  });
  fireEvent.change(
    screen.getByLabelText("Monthly amount you’d pay instead ($)"),
    { target: { value: "200" } },
  );
  pointAt(container, 576);

  const chart = within(screen.getByRole("region", { name: "Payoff chart" }));
  expect(chart.getByText("Principal this period")).toBeVisible();
  expect(
    chart.queryByRole("columnheader", { name: /^To date/ }),
  ).not.toBeInTheDocument();
  enableDialog(container, "mortgage-payment-dialog");
  pointAt(container, 576, "click");
  const details = within(
    screen.getByRole("dialog", { name: "Payment details" }),
  );
  expect(details.getByLabelText("Period")).toHaveValue("10");
  expect(
    details.getByRole("columnheader", { name: /^This period/ }),
  ).toBeInTheDocument();
  expect(
    details.getByRole("columnheader", { name: /^To date/ }),
  ).toBeInTheDocument();
  const cells = within(
    details.getByRole("row", { name: /^Principal paid / }),
  ).getAllByRole("cell");
  expect(within(cells[0]).getByText("$0.00")).toBeInTheDocument();
  expect(within(cells[0]).getByText("$100.00")).toBeInTheDocument();
  expect(within(cells[1]).getByText("$1,200.00")).toBeInTheDocument();
  expect(within(cells[1]).getByText("$1,000.00")).toBeInTheDocument();
  fireEvent.change(details.getByLabelText("Period"), {
    target: { value: "2" },
  });
  expect(within(cells[1]).getByText("$400.00")).toBeVisible();
});

test("expands the chart and preserves its view when it closes", () => {
  const { container } = render(<MortgagePayoff />);
  fireEvent.change(screen.getByLabelText("Try an example"), {
    target: { value: "lumpSum" },
  });
  const dialog = enableDialog(container, "mortgage-chart-dialog");
  fireEvent.click(screen.getByRole("button", { name: "Expand chart" }));
  const expandedChart = within(
    screen.getByRole("dialog", { name: "Expanded payoff chart" }),
  );
  expect(expandedChart.getByText("Your plan")).toBeInTheDocument();
  fireEvent.click(
    expandedChart.getByRole("button", { name: "Principal & interest paid" }),
  );
  fireEvent.click(
    expandedChart.getByRole("button", { name: "Close expanded chart" }),
  );
  expect(dialog).not.toHaveAttribute("open");
  expect(
    screen.getByRole("button", {
      name: "Principal & interest paid",
      pressed: true,
    }),
  ).toBeInTheDocument();
});
