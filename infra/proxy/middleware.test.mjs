import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import middleware, { config } from "./middleware.js";

const bot = { "user-agent": "Mozilla/5.0 (compatible; GPTBot/1.2)" };
let calls;
const realFetch = globalThis.fetch;
beforeEach(() => {
  calls = [];
  process.env.PEEC_SITE_ID = "site_test";
  process.env.PEEC_SITE_KEY = "key_test";
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return new Response("<main>agent version</main>", { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
  };
});
afterEach(() => (globalThis.fetch = realFetch));

describe("docs proxy middleware", () => {
  it("asks Peec for a page and serves the agent version it returns", async () => {
    const response = await middleware(new Request("https://docs.dazie.io/quickstart?x=1", { headers: bot }));
    assert.equal(calls[0].url, "https://surface.peec.ai/v1/site_test/quickstart?x=1");
    assert.equal(calls[0].init.headers["x-peec-user-agent"], bot["user-agent"]);
    assert.equal(await response.text(), "<main>agent version</main>");
  });

  it("passes through files, Markdown exports and non-GET requests", async () => {
    for (const path of ["/llms.txt", "/quickstart.md", "/logo/dazie.png"]) assert.equal(await middleware(new Request(`https://docs.dazie.io${path}`, { headers: bot })), undefined);
    assert.equal(await middleware(new Request("https://docs.dazie.io/", { method: "POST" })), undefined);
    assert.equal(calls.length, 0);
  });

  it("passes through when Peec has no agent version", async () => {
    globalThis.fetch = async () => new Response("", { status: 204 });
    assert.equal(await middleware(new Request("https://docs.dazie.io/faq", { headers: bot })), undefined);
  });

  it("leaves a Markdown request to Mintlify when Peec answers with HTML", async () => {
    const response = await middleware(new Request("https://docs.dazie.io/quickstart", { headers: { ...bot, accept: "text/markdown" } }));
    assert.equal(response, undefined);
    assert.equal(calls.length, 1);
  });

  it("serves Peec's version of a Markdown request when it is Markdown", async () => {
    globalThis.fetch = async () => new Response("# agent", { status: 200, headers: { "content-type": "text/markdown" } });
    const response = await middleware(new Request("https://docs.dazie.io/quickstart", { headers: { ...bot, accept: "text/markdown" } }));
    assert.equal(await response.text(), "# agent");
  });

  it("does nothing without the Peec site credentials", async () => {
    delete process.env.PEEC_SITE_KEY;
    assert.equal(await middleware(new Request("https://docs.dazie.io/faq", { headers: bot })), undefined);
  });

  it("keeps Mintlify internals, well-known files and the docs MCP out of the matcher", () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`);
    for (const path of ["/_mintlify/api/request", "/.well-known/agent-card.json", "/mcp"]) assert.equal(matcher.test(path), false, path);
    assert.equal(matcher.test("/quickstart"), true);
  });
});
