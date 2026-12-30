import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readdirSync } from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import * as authRoute from "@/app/api/auth/[...auth]/route";
import * as imageRoute from "@/app/api/image/[...path]/route";

/**
 * Checks that the route handlers which pass requests on to the backend can't be
 * tricked into reaching any other part of it. The backend may not be
 * exposed publicly, so a proxy that lets a path escape would open it up.
 */

const BACKEND = "http://backend:5000";

vi.mock("@/lib/env", () => ({
  webEnv: { CELLARBOSS_SERVER: "http://backend:5000" },
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ cookie: "session=made-up" }),
}));

type Handler = (
  req: NextRequest,
  ctx: { params: Promise<Record<string, string[]>> },
) => Promise<Response>;

/** Route handlers that build a backend path from the request's own path. */
const PROXIES = [
  {
    file: "api/auth/[...auth]/route.ts",
    prefix: "/api/auth/",
    route: authRoute,
  },
  {
    file: "api/image/[...path]/route.ts",
    prefix: "/api/image/",
    route: imageRoute,
  },
];

/** Route handlers that only call fixed backend paths. */
const FIXED_PATH_ROUTES = ["logout/route.ts"];

const ESCAPES = [
  "../wine",
  "%2e%2e/wine",
  "..%2fwine",
  "..%2f..%2fmcp",
  "%2e%2e%2f%2e%2e%2fmcp",
  "..%5cwine",
  "..%5c..%5cmcp",
  "12/..%2f..%2fwine",
  "%2fwine",
  "%09..%2fwine",
];

const fetchMock = vi.fn<typeof fetch>();

/** Sends a request the way Next.js does, with decoded path segments. */
async function send(
  { file, prefix, route }: (typeof PROXIES)[number],
  method: string,
  subPath: string,
) {
  const param = /\[\.\.\.(\w+)\]/.exec(file)![1];
  const segments = subPath.split("/").map(decodeURIComponent);
  const handler = (route as unknown as Record<string, Handler>)[method];
  const req = new NextRequest(`http://localhost:3000${prefix}${subPath}`, {
    method,
  });
  await handler(req, { params: Promise.resolve({ [param]: segments }) });
}

/** The backend path a request reached, as the backend would see it. */
function reachedPaths() {
  return fetchMock.mock.calls.map(([url]) => {
    const { origin, pathname } = new URL(url as string);
    expect(origin).toBe(BACKEND);
    return pathname;
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => new Response("{}"));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it("covers every route handler", () => {
  const files = readdirSync(path.resolve(__dirname, "../../app"), {
    recursive: true,
    encoding: "utf8",
  })
    .map((file) => file.split(path.sep).join("/"))
    .filter((file) => /(^|\/)route\.tsx?$/.test(file));

  expect(files.sort()).toEqual(
    [...PROXIES.map(({ file }) => file), ...FIXED_PATH_ROUTES].sort(),
  );
});

describe.each(PROXIES)("$file", (proxy) => {
  const methods = Object.keys(proxy.route);

  it.each(methods)("%s forwards a normal path", async (method) => {
    await send(proxy, method, "12");
    expect(reachedPaths()).toEqual([`${proxy.prefix}12`]);
  });

  it.each(methods)("%s stays within its backend path", async (method) => {
    for (const escape of ESCAPES) {
      fetchMock.mockClear();
      await send(proxy, method, escape);
      for (const reached of reachedPaths()) {
        expect(reached.startsWith(proxy.prefix), `${escape} → ${reached}`).toBe(
          true,
        );
      }
    }
  });
});
