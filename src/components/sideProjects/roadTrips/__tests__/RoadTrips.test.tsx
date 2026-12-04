import { fireEvent, render, screen, within } from "@testing-library/react";
import RoadTrips from "../RoadTrips";
import { RoadTrip } from "../types";

let mockMapClick: (event: { latlng: { lat: number; lng: number } }) => void;

jest.mock("react-leaflet", () => {
  const map = { setView: jest.fn(), fitBounds: jest.fn() };

  return {
    MapContainer: ({ children }: { children: React.ReactNode }) => (
      <div>
        {children}
        <button onClick={() => mockMapClick({ latlng: { lat: 40, lng: -86 } })}>
          First map point
        </button>
        <button onClick={() => mockMapClick({ latlng: { lat: 41, lng: -87 } })}>
          Second map point
        </button>
      </div>
    ),
    Marker: () => null,
    Polyline: () => null,
    TileLayer: () => null,
    Tooltip: () => null,
    useMap: () => map,
    useMapEvents: ({ click }: { click: typeof mockMapClick }) => {
      mockMapClick = click;
    },
  };
});

jest.mock("materialize-css", () => ({ toast: jest.fn() }));

jest.mock("../RoadTripShowcase", () => ({
  __esModule: true,
  default: ({ trips }: { trips: RoadTrip[] }) => (
    <ul>
      {trips.map(({ id, name }) => (
        <li key={id}>{name}</li>
      ))}
    </ul>
  ),
}));

test("starts from the atlas, resumes a draft, and returns to the atlas after saving", () => {
  localStorage.clear();
  render(<RoadTrips />);

  expect(screen.getByRole("heading", { name: "Trip Atlas" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Add trip" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Trip name" }), {
    target: { value: "Weekend drive" },
  });
  fireEvent.click(screen.getByRole("button", { name: "First map point" }));
  fireEvent.click(screen.getByRole("button", { name: "Second map point" }));

  fireEvent.click(screen.getByRole("button", { name: "Trip Atlas" }));
  fireEvent.click(screen.getByRole("button", { name: "Resume draft" }));
  expect(screen.getByRole("textbox", { name: "Trip name" })).toHaveValue(
    "Weekend drive",
  );
  expect(screen.getByRole("heading", { name: "Stops 2" })).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Save trip" }));
  expect(screen.getByRole("heading", { name: "Trip Atlas" })).toHaveFocus();
  expect(screen.getByText("Weekend drive")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Resume draft" }),
  ).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Manage trips" }));
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Edit" }),
  );
  expect(screen.getByRole("heading", { name: "Edit trip" })).toHaveFocus();
  expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
});
