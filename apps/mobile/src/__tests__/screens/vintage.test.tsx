import { mockSearchParams } from "../helpers/mock-navigation";
import "../helpers/mock-haptics";
import "../helpers/mock-safe-area";
import { mockApi } from "../helpers/mock-api-client";
import { mockOk } from "../helpers/mock-api";
import { screen, waitFor } from "@testing-library/react-native";
import { renderWithProviders } from "../helpers/test-utils";
import {
  storages,
  bottles,
  vintages,
  wines,
  winemakers,
} from "../helpers/fixtures";
import type { Bottle } from "@cellarboss/types";

import ViewVintageScreen from "@/app/(app)/(tabs)/(dashboard,cellar,wines,storages,more)/vintages/[id]";

jest.mock("react-native-gesture-handler/ReanimatedSwipeable", () => {
  const { View } =
    jest.requireActual<typeof import("react-native")>("react-native");
  return {
    __esModule: true,
    default: ({ children }: { children: React.ReactNode }) => (
      <View>{children}</View>
    ),
  };
});
jest.mock("@/components/vintage/VintageDetailsCard", () => ({
  VintageDetailsCard: () => null,
}));
jest.mock("@/components/tasting-notes/TastingNotesList", () => ({
  VintageTastingNotesList: () => null,
}));
jest.mock("@/components/images/ImageGallery", () => ({
  ImageGallery: () => null,
}));
jest.mock("@/components/images/ImageUpload", () => ({
  ImageUpload: () => null,
}));

const bottle = (id: number, status: Bottle["status"]): Bottle => ({
  ...bottles[0],
  id,
  vintageId: 1,
  status,
});

describe("ViewVintageScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchParams.id = "1";
    mockApi.vintages.getById.mockResolvedValue(mockOk(vintages[0]));
    mockApi.storages.getAll.mockResolvedValue(mockOk(storages));
    mockApi.wines.getAll.mockResolvedValue(mockOk(wines));
    mockApi.winemakers.getAll.mockResolvedValue(mockOk(winemakers));
  });

  afterEach(() => {
    delete (mockSearchParams as Record<string, string>).id;
  });

  it("counts active and past bottles separately", async () => {
    mockApi.bottles.getAll.mockResolvedValue(
      mockOk([
        bottle(1, "stored"),
        bottle(2, "in-primeur"),
        bottle(3, "drunk"),
        bottle(4, "sold"),
        bottle(5, "gifted"),
      ]),
    );
    renderWithProviders(<ViewVintageScreen />);

    await waitFor(() => {
      expect(screen.getByText("Bottles (2)")).toBeTruthy();
    });
    expect(screen.getByText("Past bottles (3)")).toBeTruthy();
  });

  it("hides the past bottles group when there are none", async () => {
    mockApi.bottles.getAll.mockResolvedValue(mockOk([bottle(1, "stored")]));
    renderWithProviders(<ViewVintageScreen />);

    await waitFor(() => {
      expect(screen.getByText("Bottles (1)")).toBeTruthy();
    });
    expect(screen.queryByText(/Past bottles/)).toBeNull();
  });
});
