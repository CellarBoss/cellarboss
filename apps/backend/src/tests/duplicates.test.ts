import { describe, it, expect, beforeEach, beforeAll } from "vitest";
import type { OpenAPIHono } from "@hono/zod-openapi";
import {
  createTestAppWithAuth,
  createTestCountry,
  createTestGrape,
  createTestLocation,
  createTestRegion,
  createTestStorage,
  createTestVintage,
  createTestWine,
  createTestWineMaker,
  runMigrations,
  cleanDatabase,
} from "./setup";
import { registerCountryRoutes } from "@routes/countries.routes.js";
import { registerGrapeRoutes } from "@routes/grapes.routes.js";
import { registerLocationRoutes } from "@routes/locations.routes.js";
import { registerRegionRoutes } from "@routes/regions.routes.js";
import { registerStorageRoutes } from "@routes/storages.routes.js";
import { registerVintageRoutes } from "@routes/vintages.routes.js";
import { registerWineGrapeRoutes } from "@routes/winegrapes.routes.js";
import { registerWineMakerRoutes } from "@routes/winemakers.routes.js";
import { registerWineRoutes } from "@routes/wines.routes.js";
import { nameKey } from "@utils/duplicates.js";
import { db } from "@utils/database.js";

/** Checks that create and update refuse to add a record that already exists. */

function send(
  app: OpenAPIHono,
  method: "POST" | "PUT",
  path: string,
  body: object,
) {
  return app.request(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function expectConflict(res: Response, message: string) {
  expect(res.status).toBe(409);
  expect(await res.json()).toEqual({ error: message });
}

describe("nameKey", () => {
  it("ignores case, accents and spacing", () => {
    expect(nameKey("  Château   Margaux ")).toBe(nameKey("chateau margaux"));
    expect(nameKey("Domaine de la Romanée-Conti")).toBe(
      "domaine de la romanee-conti",
    );
  });

  it("keeps names that differ by more than that apart", () => {
    expect(nameKey("Penfolds")).not.toBe(nameKey("Penfolds Wines"));
  });
});

describe("Duplicate checking", () => {
  let app: OpenAPIHono;

  beforeAll(async () => {
    await runMigrations(db);
  });

  beforeEach(async () => {
    await cleanDatabase(db);
    app = createTestAppWithAuth();
    registerCountryRoutes(app);
    registerGrapeRoutes(app);
    registerLocationRoutes(app);
    registerRegionRoutes(app);
    registerStorageRoutes(app);
    registerVintageRoutes(app);
    registerWineGrapeRoutes(app);
    registerWineMakerRoutes(app);
    registerWineRoutes(app);
  });

  describe("winemaker", () => {
    it("rejects a name that already exists, ignoring case and accents", async () => {
      await createTestWineMaker(db, "Château Margaux");
      const res = await send(app, "POST", "/winemaker", {
        name: "chateau MARGAUX",
      });
      await expectConflict(
        res,
        'A winemaker named "Château Margaux" already exists',
      );
      const rows = await db.selectFrom("winemaker").select("id").execute();
      expect(rows).toHaveLength(1);
    });

    it("allows a different name", async () => {
      await createTestWineMaker(db, "Penfolds");
      const res = await send(app, "POST", "/winemaker", {
        name: "Penfolds Wines",
      });
      expect(res.status).toBe(201);
    });

    it("rejects renaming to another winemaker's name", async () => {
      await createTestWineMaker(db, "Penfolds");
      const other = await createTestWineMaker(db, "Opus One");
      const res = await send(app, "PUT", `/winemaker/${other.id}`, {
        name: "PENFOLDS",
      });
      await expectConflict(res, 'A winemaker named "Penfolds" already exists');
    });

    it("allows a winemaker to keep or recase its own name", async () => {
      const maker = await createTestWineMaker(db, "Penfolds");
      const res = await send(app, "PUT", `/winemaker/${maker.id}`, {
        name: "PENFOLDS",
      });
      expect(res.status).toBe(200);
    });
  });

  describe("country", () => {
    it("rejects a name that differs only by case", async () => {
      await createTestCountry(db, "France");
      const res = await send(app, "POST", "/country", { name: "france" });
      await expectConflict(res, 'A country named "France" already exists');
    });

    it("rejects renaming to another country's name", async () => {
      await createTestCountry(db, "France");
      const other = await createTestCountry(db, "Italy");
      const res = await send(app, "PUT", `/country/${other.id}`, {
        name: "France",
      });
      await expectConflict(res, 'A country named "France" already exists');
    });
  });

  describe("grape", () => {
    it("rejects a name that differs only by accents", async () => {
      await createTestGrape(db, "Mourvèdre");
      const res = await send(app, "POST", "/grape", { name: "Mourvedre" });
      await expectConflict(res, 'A grape named "Mourvèdre" already exists');
    });

    it("rejects renaming to another grape's name", async () => {
      await createTestGrape(db, "Merlot");
      const other = await createTestGrape(db, "Syrah");
      const res = await send(app, "PUT", `/grape/${other.id}`, {
        name: "merlot",
      });
      await expectConflict(res, 'A grape named "Merlot" already exists');
    });
  });

  describe("location", () => {
    it("rejects a name that differs only by case", async () => {
      await createTestLocation(db, "Cellar");
      const res = await send(app, "POST", "/location", { name: "CELLAR" });
      await expectConflict(res, 'A location named "Cellar" already exists');
    });

    it("rejects renaming to another location's name", async () => {
      await createTestLocation(db, "Cellar");
      const other = await createTestLocation(db, "Garage");
      const res = await send(app, "PUT", `/location/${other.id}`, {
        name: "cellar",
      });
      await expectConflict(res, 'A location named "Cellar" already exists');
    });
  });

  describe("region", () => {
    it("rejects a name already used in the same country", async () => {
      const france = await createTestCountry(db, "France");
      await createTestRegion(db, france.id, "Rhône");
      const res = await send(app, "POST", "/region", {
        name: "rhone",
        countryId: france.id,
      });
      await expectConflict(
        res,
        'A region named "Rhône" already exists in this country',
      );
    });

    it("allows the same name in a different country", async () => {
      const france = await createTestCountry(db, "France");
      const usa = await createTestCountry(db, "United States");
      await createTestRegion(db, france.id, "Champagne");
      const res = await send(app, "POST", "/region", {
        name: "Champagne",
        countryId: usa.id,
      });
      expect(res.status).toBe(201);
    });

    it("rejects moving a region into a country that has that name", async () => {
      const france = await createTestCountry(db, "France");
      const usa = await createTestCountry(db, "United States");
      await createTestRegion(db, france.id, "Champagne");
      const other = await createTestRegion(db, usa.id, "Champagne");
      const res = await send(app, "PUT", `/region/${other.id}`, {
        countryId: france.id,
      });
      await expectConflict(
        res,
        'A region named "Champagne" already exists in this country',
      );
    });
  });

  describe("storage", () => {
    it("rejects a name already used in the same location", async () => {
      const cellar = await createTestLocation(db, "Cellar");
      await createTestStorage(db, cellar.id, "Rack A");
      const res = await send(app, "POST", "/storage", {
        name: "rack a",
        locationId: cellar.id,
        parent: null,
      });
      await expectConflict(
        res,
        'A storage named "Rack A" already exists in this location',
      );
    });

    it("allows the same name in a different location or parent", async () => {
      const cellar = await createTestLocation(db, "Cellar");
      const garage = await createTestLocation(db, "Garage");
      const rack = await createTestStorage(db, cellar.id, "Rack A");
      const inGarage = await send(app, "POST", "/storage", {
        name: "Rack A",
        locationId: garage.id,
        parent: null,
      });
      expect(inGarage.status).toBe(201);
      const inRack = await send(app, "POST", "/storage", {
        name: "Rack A",
        locationId: cellar.id,
        parent: rack.id,
      });
      expect(inRack.status).toBe(201);
    });

    it("rejects a name already used under the same parent", async () => {
      const cellar = await createTestLocation(db, "Cellar");
      const rack = await createTestStorage(db, cellar.id, "Rack A");
      await send(app, "POST", "/storage", {
        name: "Shelf 1",
        locationId: cellar.id,
        parent: rack.id,
      });
      const res = await send(app, "POST", "/storage", {
        name: "SHELF 1",
        locationId: cellar.id,
        parent: rack.id,
      });
      await expectConflict(
        res,
        'A storage named "Shelf 1" already exists in this storage',
      );
    });

    it("rejects renaming to a sibling's name", async () => {
      const cellar = await createTestLocation(db, "Cellar");
      await createTestStorage(db, cellar.id, "Rack A");
      const other = await createTestStorage(db, cellar.id, "Rack B");
      const res = await send(app, "PUT", `/storage/${other.id}`, {
        name: "Rack A",
      });
      await expectConflict(
        res,
        'A storage named "Rack A" already exists in this location',
      );
    });
  });

  describe("wine", () => {
    it("rejects a name the same winemaker already uses", async () => {
      const maker = await createTestWineMaker(db, "Penfolds");
      await createTestWine(db, maker.id, null, "Grange");
      const res = await send(app, "POST", "/wine", {
        name: "grange",
        wineMakerId: maker.id,
        regionId: null,
        type: "red",
      });
      await expectConflict(
        res,
        'A wine named "Grange" already exists for this winemaker',
      );
    });

    it("allows the same name from a different winemaker", async () => {
      const maker = await createTestWineMaker(db, "Penfolds");
      const other = await createTestWineMaker(db, "Opus One");
      await createTestWine(db, maker.id, null, "Reserve");
      const res = await send(app, "POST", "/wine", {
        name: "Reserve",
        wineMakerId: other.id,
        regionId: null,
        type: "red",
      });
      expect(res.status).toBe(201);
    });

    it("rejects moving a wine to a winemaker that has that name", async () => {
      const maker = await createTestWineMaker(db, "Penfolds");
      const other = await createTestWineMaker(db, "Opus One");
      await createTestWine(db, maker.id, null, "Reserve");
      const wine = await createTestWine(db, other.id, null, "Reserve");
      const res = await send(app, "PUT", `/wine/${wine.id}`, {
        wineMakerId: maker.id,
      });
      await expectConflict(
        res,
        'A wine named "Reserve" already exists for this winemaker',
      );
    });
  });

  describe("vintage", () => {
    it("rejects a year the wine already has", async () => {
      const maker = await createTestWineMaker(db);
      const wine = await createTestWine(db, maker.id);
      await createTestVintage(db, wine.id, 2015);
      const res = await send(app, "POST", "/vintage", {
        wineId: wine.id,
        year: 2015,
        drinkFrom: null,
        drinkUntil: null,
      });
      await expectConflict(res, "This wine already has a 2015 vintage");
    });

    it("rejects a second non-vintage entry", async () => {
      const maker = await createTestWineMaker(db);
      const wine = await createTestWine(db, maker.id);
      await db
        .insertInto("vintage")
        .values({
          wineId: wine.id,
          year: null,
          drinkFrom: null,
          drinkUntil: null,
        })
        .execute();
      const res = await send(app, "POST", "/vintage", {
        wineId: wine.id,
        year: null,
        drinkFrom: null,
        drinkUntil: null,
      });
      await expectConflict(res, "This wine already has a non-vintage entry");
    });

    it("allows the same year on a different wine", async () => {
      const maker = await createTestWineMaker(db);
      const wine = await createTestWine(db, maker.id, null, "First");
      const other = await createTestWine(db, maker.id, null, "Second");
      await createTestVintage(db, wine.id, 2015);
      const res = await send(app, "POST", "/vintage", {
        wineId: other.id,
        year: 2015,
        drinkFrom: null,
        drinkUntil: null,
      });
      expect(res.status).toBe(201);
    });

    it("rejects changing a vintage to a year the wine already has", async () => {
      const maker = await createTestWineMaker(db);
      const wine = await createTestWine(db, maker.id);
      await createTestVintage(db, wine.id, 2015);
      const vintage = await createTestVintage(db, wine.id, 2016);
      const res = await send(app, "PUT", `/vintage/${vintage.id}`, {
        year: 2015,
      });
      await expectConflict(res, "This wine already has a 2015 vintage");
    });

    it("allows updating a vintage without changing its year", async () => {
      const maker = await createTestWineMaker(db);
      const wine = await createTestWine(db, maker.id);
      const vintage = await createTestVintage(db, wine.id, 2015);
      const res = await send(app, "PUT", `/vintage/${vintage.id}`, {
        year: 2015,
        drinkFrom: 2020,
      });
      expect(res.status).toBe(200);
    });
  });

  describe("winegrape", () => {
    it("rejects adding the same grape to a wine twice", async () => {
      const maker = await createTestWineMaker(db);
      const wine = await createTestWine(db, maker.id);
      const grape = await createTestGrape(db, "Shiraz");
      const first = await send(app, "POST", "/winegrape", {
        wineId: wine.id,
        grapeId: grape.id,
      });
      expect(first.status).toBe(201);
      const res = await send(app, "POST", "/winegrape", {
        wineId: wine.id,
        grapeId: grape.id,
      });
      await expectConflict(res, "A record with these values already exists");
    });
  });
});
