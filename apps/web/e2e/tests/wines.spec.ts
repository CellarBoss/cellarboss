import { test, expect, setState } from "../fixtures/auth";
import { fieldCombobox } from "../fixtures/form";

test.describe("Wines page", () => {
  test.beforeEach(async () => {
    await setState({
      winemakers: [
        { id: 1, name: "Château Margaux" },
        { id: 2, name: "Domaine Leflaive" },
      ],
      regions: [
        { id: 1, name: "Bordeaux", countryId: 1 },
        { id: 2, name: "Burgundy", countryId: 1 },
      ],
      countries: [{ id: 1, name: "France" }],
      wines: [
        {
          id: 1,
          name: "Margaux Reserve",
          type: "red",
          wineMakerId: 1,
          regionId: 1,
        },
        {
          id: 2,
          name: "Blanc de Blanc",
          type: "white",
          wineMakerId: 2,
          regionId: 2,
        },
        {
          id: 3,
          name: "Rosé d'Été",
          type: "rose",
          wineMakerId: 1,
          regionId: null,
        },
      ],
    });
  });

  test("renders wines table with all wines", async ({ adminPage: page }) => {
    await page.goto("/wines");

    await expect(page.getByText("Margaux Reserve")).toBeVisible();
    await expect(page.getByText("Blanc de Blanc")).toBeVisible();
    await expect(page.getByText("Rosé d'Été")).toBeVisible();
  });

  test("shows Wines heading", async ({ adminPage: page }) => {
    await page.goto("/wines");

    await expect(page.getByRole("heading", { name: "Wines" })).toBeVisible();
  });

  test("search filters wines and updates URL", async ({ adminPage: page }) => {
    await page.goto("/wines");
    await expect(page.getByText("Margaux Reserve")).toBeVisible();

    await page.getByPlaceholder("Search...").fill("blanc");

    await expect(page.getByText("Blanc de Blanc")).toBeVisible();
    await expect(page.getByText("Margaux Reserve")).not.toBeVisible();
    await expect(page).toHaveURL(/search=blanc/);
  });

  test("Add Wine button navigates to new wine page", async ({
    adminPage: page,
  }) => {
    await page.goto("/wines");

    await page.getByRole("button", { name: /create new wine/i }).click();
    await expect(page).toHaveURL("/wines/new");
  });

  test("empty table shows no results message", async ({ adminPage: page }) => {
    await setState({ wines: [] });
    await page.goto("/wines");

    await expect(page.getByText("No results.")).toBeVisible();
  });

  test("clicking wine name navigates to detail page", async ({
    adminPage: page,
  }) => {
    await page.goto("/wines");

    await page.getByRole("link", { name: "Margaux Reserve" }).click();
    await expect(page).toHaveURL("/wines/1");
  });

  test("winemaker name links to winemaker detail", async ({
    adminPage: page,
  }) => {
    await page.goto("/wines");

    await expect(
      page.getByRole("link", { name: "Château Margaux" }).first(),
    ).toBeVisible();
  });

  test("new wine form pre-selects winemaker from URL parameter", async ({
    adminPage: page,
  }) => {
    await page.goto("/wines/new?winemakerId=2");

    await expect(fieldCombobox(page, "Winemaker")).toHaveText(
      /Domaine Leflaive/,
    );
  });

  test("new wine form pre-selects region from URL parameter", async ({
    adminPage: page,
  }) => {
    await page.goto("/wines/new?regionId=2");

    await expect(fieldCombobox(page, "Region")).toHaveText(/Burgundy/);
  });

  test("new wine form has no selection without URL parameters", async ({
    adminPage: page,
  }) => {
    await page.goto("/wines/new");

    await expect(fieldCombobox(page, "Winemaker")).toHaveText(
      /Choose an option/,
    );
    await expect(fieldCombobox(page, "Region")).toHaveText(/Choose an option/);
  });

  test("Add wine from winemaker page pre-selects that winemaker", async ({
    adminPage: page,
  }) => {
    await page.goto("/winemakers/1");

    await page.getByRole("link", { name: "Add wine" }).click();

    await expect(page).toHaveURL(/\/wines\/new\?winemakerId=1/);
    await expect(fieldCombobox(page, "Winemaker")).toHaveText(
      /Château Margaux/,
    );
  });

  test("Add wine from region page pre-selects that region", async ({
    adminPage: page,
  }) => {
    await page.goto("/regions/2");

    await page.getByRole("link", { name: "Add wine" }).click();

    await expect(page).toHaveURL(/\/wines\/new\?regionId=2/);
    await expect(fieldCombobox(page, "Region")).toHaveText(/Burgundy/);
  });

  test("shows embedded vintage, tasting note and bottle counts", async ({
    adminPage: page,
  }) => {
    const note = (id: number, vintageId: number) => ({
      id,
      vintageId,
      date: "2025-11-15T19:30:00.000Z",
      authorId: "admin-1",
      author: "Test Admin",
      score: 8,
      notes: "Note",
    });
    const bottle = (id: number, vintageId: number, status: string) => ({
      id,
      vintageId,
      status,
      purchaseDate: "2024-01-01",
      purchasePrice: 20,
      storageId: null,
      size: "standard",
    });
    await setState({
      wines: [
        {
          id: 1,
          name: "Margaux Reserve",
          type: "red",
          wineMakerId: 1,
          regionId: 1,
        },
      ],
      vintages: [
        { id: 1, wineId: 1, year: 2015, drinkFrom: null, drinkUntil: null },
        { id: 2, wineId: 1, year: 2016, drinkFrom: null, drinkUntil: null },
        { id: 3, wineId: 1, year: 2014, drinkFrom: null, drinkUntil: null },
      ],
      tastingNotes: [note(1, 1), note(2, 1), note(3, 2)],
      bottles: [
        bottle(1, 1, "stored"),
        bottle(2, 1, "stored"),
        bottle(3, 1, "drunk"),
        bottle(4, 2, "ordered"),
        bottle(5, 3, "drunk"),
      ],
    });
    await page.goto("/wines?expanded=1");

    const notesButtons = page.getByRole("button", {
      name: "View Tasting Notes",
    });
    // Wine row total, then one button per vintage (2016 first)
    await expect(notesButtons.nth(0)).toHaveText("3");
    await expect(notesButtons.nth(1)).toHaveText("1");
    await expect(notesButtons.nth(2)).toHaveText("2");

    await expect(page.getByRole("link", { name: "2 Stored" })).toBeVisible();
    await expect(page.getByRole("link", { name: "1 Ordered" })).toBeVisible();
    await expect(page.getByText("1 Drunk")).not.toBeVisible();
    await expect(
      page
        .getByRole("row", { name: /^2014/ })
        .getByRole("cell", { name: "None", exact: true }),
    ).toBeVisible();

    const vintagesButton = page.getByRole("button", { name: "Add vintage" });
    await expect(vintagesButton).toHaveText("3");

    // Active bottles only: 2 stored + 1 ordered, leaving out the drunk one
    const bottlesButton = page.getByRole("button", { name: "View Bottles" });
    await expect(bottlesButton).toHaveText("3");
    await bottlesButton.click();
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/bottles" &&
        url.searchParams.get("wineId") === "1" &&
        url.searchParams.get("status") === "ordered,stored,in-primeur",
    );
    await expect(
      page.getByRole("checkbox", { name: "Select row" }),
    ).toHaveCount(3);
  });

  test("row buttons line up whatever the counts", async ({
    adminPage: page,
  }) => {
    // Vintage n belongs to wine n, holding 1, 12 and 123 bottles
    const bottleCounts = [1, 12, 123];
    await setState({
      vintages: bottleCounts.map((_, i) => ({
        id: i + 1,
        wineId: i + 1,
        year: 2015,
        drinkFrom: null,
        drinkUntil: null,
      })),
      tastingNotes: [],
      bottles: bottleCounts.flatMap((count, i) =>
        Array.from({ length: count }, (_, n) => ({
          id: i * 1000 + n,
          vintageId: i + 1,
          status: "stored",
          purchaseDate: "2024-01-01",
          purchasePrice: 20,
          storageId: null,
          size: "standard",
        })),
      ),
    });
    await page.goto("/wines");

    for (const name of [
      "Add vintage",
      "View Bottles",
      "View Tasting Notes",
      "Edit",
      "Delete",
    ]) {
      const buttons = page
        .getByRole("row")
        .getByRole("button", { name, exact: true });
      await expect(buttons).toHaveCount(3);
      const lefts = await buttons.evaluateAll((els) =>
        els.map((el) => Math.round(el.getBoundingClientRect().left)),
      );
      expect(new Set(lefts).size, `${name} buttons at ${lefts}`).toBe(1);
    }
  });

  test("vintage button count follows a deletion, and it opens the new vintage form", async ({
    adminPage: page,
  }) => {
    await setState({
      vintages: [2015, 2016].map((year, i) => ({
        id: i + 1,
        wineId: 1,
        year,
        drinkFrom: null,
        drinkUntil: null,
      })),
      tastingNotes: [],
      bottles: [],
    });
    await page.goto("/wines?search=margaux&expanded=1");

    const vintagesButton = page.getByRole("button", { name: "Add vintage" });
    await expect(vintagesButton).toHaveText("2");

    await page
      .getByRole("row", { name: /^2016/ })
      .getByRole("button", { name: "Delete" })
      .click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: /delete|continue/i })
      .click();
    await expect(vintagesButton).toHaveText("1");

    await vintagesButton.click();
    await expect(page).toHaveURL("/vintages/new?wineId=1");
  });
});
