const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");

function load(file, deps = {}, extraGlobals = {}) {
  const exports = {};
  const { outputText } = ts.transpileModule(readFileSync(resolve(__dirname, "..", file), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  });
  vm.runInNewContext(outputText, {
    exports,
    require: (name) => deps[name] ?? require(name),
    URL,
    ...extraGlobals,
  });
  return exports;
}

const id = "9a50db43-e982-4054-b769-82d46286bca9";

test("Admin proxy exposes only the coupon list, creation, and exact UUID PATCH routes", async () => {
  const forwarded = [];
  const route = load("src/app/api/admin/backend/[...path]/route.ts", {
    "next/server": { NextResponse: Response },
    "@/lib/admin-api-route": {
      proxyAdminRequest: async (request, path) => {
        forwarded.push([request.method, path]);
        return new Response(null, { status: 204 });
      },
    },
  });
  async function send(method, endpoint) {
    const request = new Request(`http://localhost:3001/api/admin/backend${endpoint}`, { method });
    return route[method](request, {
      params: Promise.resolve({ path: endpoint.split("?")[0].slice(1).split("/") }),
    });
  }
  const featurePath = `/admin/coupons/${id}/featured`;
  const allowed = [
    ["GET", "/admin/coupons"],
    ["POST", "/admin/coupons"],
    ["PATCH", `/admin/coupons/${id}`],
    ["PATCH", featurePath],
  ];
  for (const [method, path] of allowed) {
    assert.equal((await send(method, path)).status, 204);
  }
  for (const [method, path] of [
    ["DELETE", `/admin/coupons/${id}`],
    ["GET", `/admin/coupons/${id}`],
    ["POST", `/admin/coupons/${id}`],
    ["PATCH", "/admin/coupons"],
    ["PATCH", `/admin/coupons/${"-".repeat(36)}`],
    ["PATCH", `/admin/coupons/${id}/extra`],
    ["GET", "/admin/coupons?debug=1"],
    ["GET", featurePath],
    ["POST", featurePath],
    ["DELETE", featurePath],
    ["PATCH", `${featurePath}/extra`],
    ["PATCH", `${featurePath}?debug=1`],
    ["PATCH", "/admin/coupons/not-a-uuid/featured"],
  ]) {
    assert.equal((await send(method, path)).status, 404);
  }
  assert.deepEqual(forwarded, allowed);
});

test("the Sale Strip mutation sends only the featured flag and returns the authoritative list", async () => {
  const first = { id, featured: false };
  const second = { id: "c20f27a2-784e-4dc9-9009-242175bdb586", featured: true };
  const calls = [];
  const { nestjsApi } = load("src/lib/nestjs-api.ts", {
    "@/lib/safe-api-error": {},
  }, {
    Headers,
    fetch: async (url, init) => {
      calls.push([url, init.method, JSON.parse(init.body)]);
      return Response.json([first, second]);
    },
  });

  const result = await nestjsApi.coupons.setFeatured(second.id, true);
  assert.deepEqual(result, [first, second]);
  await nestjsApi.coupons.setFeatured(second.id, false);
  assert.deepEqual(calls, [
    [`/api/admin/backend/admin/coupons/${second.id}/featured`, "PATCH", { featured: true }],
    [`/api/admin/backend/admin/coupons/${second.id}/featured`, "PATCH", { featured: false }],
  ]);
});

function toForm(entries) {
  const form = new FormData();
  for (const [key, value] of Object.entries(entries)) form.set(key, value);
  return form;
}

test("coupon form normalizes code, converts dollar inputs to exact cents, and preserves the optional limits", () => {
  const { readCouponInput } = load("src/lib/admin-coupons.ts");
  const fixed = readCouponInput(toForm({ code: " winter-25 ", kind: "fixed", value: "2.05", minimumSubtotal: "10.01", maxUses: "12" }));
  assert.deepEqual(JSON.parse(JSON.stringify(fixed)), { code: "WINTER-25", kind: "fixed", value: 205, minimumSubtotalMinor: 1001, expiresAt: null, maxUses: 12 });
  assert.equal(readCouponInput(toForm({ code: "coupon", kind: "percent", value: "15" })).value, 15);
});

test("coupon input rejects fractional percentages, unsupported codes, oversized limits, and past expiry", () => {
  const { readCouponInput } = load("src/lib/admin-coupons.ts");
  const base = { code: "WINTER", kind: "percent", value: "10" };
  for (const override of [{ code: "COUPON!" }, { kind: "fixed", value: "2.005" }, { value: "12.5" }, { value: "100" }, { maxUses: "1000001" }, { expiresAt: "2020-01-01T12:00" }, { minimumSubtotal: "1000000.01" }]) {
    assert.throws(() => readCouponInput(toForm({ ...base, ...override })));
  }
});

test("Admin proxy forwards only the explicit rental routes", async () => {
  const forwarded = [];
  const route = load("src/app/api/admin/backend/[...path]/route.ts", {
    "next/server": { NextResponse: Response },
    "@/lib/admin-api-route": {
      proxyAdminRequest: async (request, path) => {
        forwarded.push([request.method, path]);
        return new Response(null, { status: 204 });
      },
    },
  });
  async function send(method, endpoint) {
    const request = new Request(`http://localhost:3001/api/admin/backend${endpoint}`, { method });
    return route[method](request, {
      params: Promise.resolve({ path: endpoint.split("?")[0].slice(1).split("/") }),
    });
  }
  const allowed = [
    ["GET", "/admin/rentals"],
    ["GET", "/admin/rentals/orders"],
    ["GET", "/admin/rentals/requests"],
    ["GET", "/admin/rentals/requests/shoppers?title=Forza+Horizon+6&platform=ps5&page=1"],
    ["POST", "/admin/rentals"],
    ["PATCH", `/admin/rentals/${id}`],
    ["POST", `/admin/rentals/orders/${id}/activate`],
    ["POST", `/admin/rentals/orders/${id}/remove`],
    ["POST", `/admin/rentals/orders/${id}/correct`],
    ["PATCH", "/admin/rentals/requests/settings"],
    ["POST", "/admin/rentals/requests/moderate"],
  ];
  for (const [method, endpoint] of allowed)
    assert.equal((await send(method, endpoint)).status, 204);

  for (const [method, endpoint] of [
    ["DELETE", `/admin/rentals/${id}`],
    ["POST", "/admin/rentals/orders/not-a-uuid/activate"],
    ["POST", `/admin/rentals/orders/${id}/activate?override=1`],
    ["POST", `/admin/rentals/orders/${id}/unexpected`],
    ["GET", "/admin/rentals/requests/settings"],
    ["POST", "/admin/rentals/requests/shoppers?title=Forza&platform=ps5"],
  ]) assert.equal((await send(method, endpoint)).status, 404);

  assert.deepEqual(forwarded, allowed);
});
