import {
  createEvent,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";
import MortgagePayoff from "./MortgagePayoff";

jest.mock("recharts", () => {
  const { cloneElement } = jest.requireActual<typeof import("react")>("react");
  return {
    ...jest.requireActual("recharts"),
    ResponsiveContainer: ({ children }: { children: ReactElement }) =>
      cloneElement(children, { width: 700, height: 350 }),
  };
});

test("compares a user's payment and preserves their inputs while previewing an example", () => {
  render(<MortgagePayoff />);

  expect(
    screen.queryByRole("heading", { name: "Payoff comparison" }),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Starting loan balance ($)"), {
    target: { value: "300000" },
  });
  fireEvent.change(screen.getByLabelText("Annual interest rate (%)"), {
    target: { value: "6" },
  });
  expect(
    within(
      screen.getByRole("region", { name: "Loan and monthly payment" }),
    ).getByText("$1,798.65"),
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

  fireEvent.click(screen.getByText("HOA dues"));
  const frequency = screen.getByLabelText("HOA billing frequency");
  const dues = screen.getByLabelText("HOA dues per bill ($)");
  expect(frequency).toHaveValue("12");
  expect(dues).toHaveValue(null);
  fireEvent.change(dues, { target: { value: "120" } });
  expect(
    screen.getByText("$110.00 monthly budget with HOA"),
  ).toBeInTheDocument();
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
  expect(result.getAllByText("$250.00")).toHaveLength(2);
  expect(
    within(
      screen.getByRole("region", { name: "Payoff comparison" }),
    ).getAllByText("1 yr"),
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

function hoverChart(container: HTMLElement, x: number) {
  const plot = container.querySelector(".recharts-wrapper")!;
  const hover = createEvent.mouseOver(plot);
  Object.defineProperties(hover, {
    pageX: { value: x },
    pageY: { value: 150 },
  });
  fireEvent(plot, hover);
}

test("plots both investment accounts and shows their balances on hover", () => {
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
  expect(chart.getByText("Investments · your plan")).toBeInTheDocument();
  expect(chart.getByText("Investments · minimum + invest")).toBeInTheDocument();
  expect(container.querySelectorAll(".recharts-line-curve[d]")).toHaveLength(4);
  hoverChart(container, 350);
  expect(
    chart.getByRole("rowheader", { name: "Investment balance" }),
  ).toBeInTheDocument();
  expect(
    chart.getByRole("rowheader", { name: "Investment deposits" }),
  ).toBeInTheDocument();
  expect(
    chart.getByRole("rowheader", { name: "HOA paid" }),
  ).toBeInTheDocument();
});

test("shows period principal and cumulative principal separately after early payoff", () => {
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
  hoverChart(container, 576);

  const chart = within(screen.getByRole("region", { name: "Payoff chart" }));
  expect(
    chart.getByRole("columnheader", { name: /^This period/ }),
  ).toBeInTheDocument();
  expect(
    chart.getByRole("columnheader", { name: /^To date/ }),
  ).toBeInTheDocument();
  const cells = within(
    chart.getByRole("row", { name: /^Principal paid / }),
  ).getAllByRole("cell");
  expect(within(cells[0]).getByText("$0.00")).toBeInTheDocument();
  expect(within(cells[0]).getByText("$100.00")).toBeInTheDocument();
  expect(within(cells[1]).getByText("$1,200.00")).toBeInTheDocument();
  expect(within(cells[1]).getByText("$1,000.00")).toBeInTheDocument();
});

test("expands the chart and preserves its view when it closes", () => {
  const { container } = render(<MortgagePayoff />);
  fireEvent.change(screen.getByLabelText("Try an example"), {
    target: { value: "lumpSum" },
  });
  const dialog = container.querySelector("dialog")!;
  dialog.showModal = () => {
    dialog.open = true;
  };
  dialog.close = () => {
    dialog.open = false;
    fireEvent(dialog, new Event("close"));
  };
  fireEvent.click(screen.getByRole("button", { name: "Expand chart" }));
  const expandedChart = within(
    screen.getByRole("dialog", { name: "Expanded payoff chart" }),
  );
  expect(expandedChart.getByText("Mortgage · your plan")).toBeInTheDocument();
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
