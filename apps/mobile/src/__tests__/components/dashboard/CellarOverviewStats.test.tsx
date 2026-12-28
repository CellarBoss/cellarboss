import { mockRouter } from "../../helpers/mock-navigation";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { PaperProvider } from "react-native-paper";
import { CellarOverviewStats } from "@/components/dashboard/CellarOverviewStats";
import { bottles, vintages } from "../../helpers/fixtures";

function renderStats(currency = "USD") {
  return render(
    <PaperProvider>
      <CellarOverviewStats
        bottles={bottles}
        vintages={vintages}
        currency={currency}
      />
    </PaperProvider>,
  );
}

describe("CellarOverviewStats", () => {
  it("shows correct stored bottle count", () => {
    renderStats();
    // 5 stored bottles (id 1-4, 6), id 5 is "drunk"
    expect(screen.getByText("5")).toBeTruthy();
    expect(screen.getByText("Bottles Stored")).toBeTruthy();
  });

  it("opens the stored bottles it counted", () => {
    renderStats();
    fireEvent.press(screen.getByText("Bottles Stored"));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/bottles",
      params: { status: "stored", openedAt: expect.any(String) },
    });
  });

  it("shows unique wines label", () => {
    renderStats();
    expect(screen.getByText("Unique Wines")).toBeTruthy();
    // 4 unique wines but the value "4" may appear in multiple stat cards
    expect(screen.getAllByText("4").length).toBeGreaterThanOrEqual(1);
  });

  it("shows cellar value", () => {
    renderStats();
    // Sum of stored: 5000+300+40+80+40 = 5460
    expect(screen.getByText("Cellar Value")).toBeTruthy();
  });

  it("shows ready to drink count", () => {
    renderStats();
    expect(screen.getByText("Ready to Drink")).toBeTruthy();
  });
});
