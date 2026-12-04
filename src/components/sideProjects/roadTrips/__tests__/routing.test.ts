import { fetchDrivingRoute, resetRouteCacheForTests } from "../routing";
import { RoadTripWaypoint } from "../types";

const waypoints: RoadTripWaypoint[] = Array.from({ length: 22 }, (_, index) => ({
  name: `Stop ${index + 1}`,
  latitude: 40,
  longitude: -100 + index,
  state: "",
}));

const originalFetch = global.fetch;
const fetchMock = jest.fn();

async function mockRouteResponse(url: string) {
  const coordinates = new URL(url).pathname
    .split("/")
    .pop()!
    .split(";")
    .map((pair) => pair.split(",").map(Number));

  return {
    ok: true,
    json: async () => ({
      code: "Ok",
      routes: [{ distance: 16093.44, geometry: { coordinates } }],
    }),
  };
}

beforeEach(() => {
  window.localStorage.clear();
  resetRouteCacheForTests();
  fetchMock.mockImplementation(mockRouteResponse);
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterEach(() => {
  global.fetch = originalFetch;
});

test("requests only the changed section when a waypoint is appended to a long trip", async () => {
  await fetchDrivingRoute(waypoints.slice(0, 20));
  await fetchDrivingRoute(waypoints.slice(0, 21));
  const route = await fetchDrivingRoute(waypoints);

  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(fetchMock.mock.calls[2][0]).toContain("/-81,40;-80,40;-79,40?");
  expect(route.pathCoordinates).toEqual(
    waypoints.map(({ latitude, longitude }) => [latitude, longitude]),
  );
  expect(route.miles).toBe(20);
});

test("shares an in-flight request for identical waypoints", async () => {
  const stops = waypoints.slice(0, 2);
  const [first, second] = await Promise.all([
    fetchDrivingRoute(stops),
    fetchDrivingRoute(stops),
  ]);

  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(first).toEqual(second);
});
