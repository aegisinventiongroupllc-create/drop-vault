import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";

describe("CCBill rejected notification privacy", () => {
  it("rejects an unapproved source without logging its address", async () => {
    const source = readFileSync("supabase/functions/ccbill-webhook/index.ts", "utf8");
    const compiled = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    let handler: ((request: Request) => Promise<Response>) | undefined;
    const warn = vi.fn();
    const error = vi.fn();
    const secret = "synthetic-test-webhook-secret-only";
    runInNewContext(compiled, {
      exports: {},
      require: () => ({}),
      Request, Response, URL,
      console: { warn, error },
      Deno: {
        env: { get: (name: string) => name === "CCBILL_WEBHOOK_SECRET" ? secret : undefined },
        serve: (callback: typeof handler) => { handler = callback; },
      },
    });
    if (!handler) throw new Error("Webhook handler was not registered");
    const address = "203.0.113.42";
    const response = await handler(new Request("https://example.test/notice", {
      method: "POST",
      headers: { "x-dtt-webhook-key": secret, "x-forwarded-for": address },
    }));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "forbidden" });
    expect(warn).toHaveBeenCalledWith("ccbill webhook rejected: source not allowed");
    expect(JSON.stringify([...warn.mock.calls, ...error.mock.calls])).not.toContain(address);
    expect(JSON.stringify([...warn.mock.calls, ...error.mock.calls])).not.toContain(secret);
  });
});