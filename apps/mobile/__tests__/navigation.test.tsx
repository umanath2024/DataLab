import { renderRouter, screen, waitFor } from "expo-router/testing-library";
import { Text } from "react-native";

let mockSession: unknown = null;
jest.mock("@/lib/supabase", () => ({
  WEB_URL: "",
  supabase: {
    auth: {
      getSession: jest.fn(async () => ({ data: { session: mockSession } })),
      onAuthStateChange: jest.fn(() => ({ data: { subscription: { unsubscribe: () => {} } } })),
      signOut: jest.fn(async () => {}),
    },
  },
  api: {},
}));

// Real root layout + auth gate; lightweight stand-ins for data screens.
const routes = {
  _layout: require("../app/_layout").default,
  index: require("../app/index").default,
  "(auth)/_layout": require("../app/(auth)/_layout").default,
  "(auth)/login": () => <Text>LOGIN SCREEN</Text>,
  "(auth)/signup": () => <Text>SIGNUP SCREEN</Text>,
  "(tabs)/_layout": require("../app/(tabs)/_layout").default,
  "(tabs)/index": () => <Text>HOME SCREEN</Text>,
  "(tabs)/learn": () => <Text>LEARN SCREEN</Text>,
  "(tabs)/review": () => <Text>REVIEW SCREEN</Text>,
  "(tabs)/account": () => <Text>ACCOUNT SCREEN</Text>,
};

describe("mobile navigation", () => {
  it("sends signed-out users to the login screen", async () => {
    mockSession = null;
    renderRouter(routes, { initialUrl: "/" });
    await waitFor(() => expect(screen.getByText("LOGIN SCREEN")).toBeTruthy());
  });
  it("sends signed-in users to the tabbed app with all four tabs", async () => {
    mockSession = { user: { id: "u1", email: "s@test.local" } };
    renderRouter(routes, { initialUrl: "/" });
    await waitFor(() => expect(screen.getByText("HOME SCREEN")).toBeTruthy());
    for (const tab of ["Home", "Learn", "Review", "Account"]) expect(screen.getAllByText(tab).length).toBeGreaterThan(0);
  });
  it("blocks signed-out deep links into the app", async () => {
    mockSession = null;
    renderRouter(routes, { initialUrl: "/learn" });
    await waitFor(() => expect(screen.getByText("LOGIN SCREEN")).toBeTruthy());
  });
});
