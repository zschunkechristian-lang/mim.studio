import { test } from "node:test";
import assert from "node:assert/strict";
import { handleContact, type Env } from "../worker/public.ts";

const env: Env = { ASSETS: { fetch: async () => new Response("asset") }, RESEND_API_KEY: "re_test" };
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("https://mim.studio/api/contact", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://mim.studio", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const ok = { email: "a@b.de", subject: "Hello", message: "Can you help?", website: "" };

test("a valid message is mailed to the studio with the visitor as reply-to", async () => {
  let sent: any;
  const res = await handleContact(post(ok), env, (async (url: string, init: RequestInit) => { sent = { url, init }; return new Response("{}", { status: 200 }); }) as unknown as typeof fetch);
  assert.equal(res.status, 200);
  assert.equal(sent.url, "https://api.resend.com/emails");
  const mail = JSON.parse(sent.init.body);
  assert.deepEqual(mail.to, ["hi@mim.studio"]);
  assert.equal(mail.reply_to, "a@b.de");
  assert.equal(mail.subject, "[mim.studio] Hello");
  assert.equal(sent.init.headers.authorization, "Bearer re_test");
});

test("html in the message is escaped", async () => {
  let mail: any;
  await handleContact(post({ ...ok, message: "<script>alert(1)</script>" }), env, (async (_u: string, init: RequestInit) => { mail = JSON.parse(init.body as string); return new Response("{}"); }) as unknown as typeof fetch);
  assert.ok(!mail.html.includes("<script>"));
  assert.ok(mail.html.includes("&lt;script&gt;"));
});

test("header injection through the subject is flattened to one line", async () => {
  let mail: any;
  await handleContact(post({ ...ok, subject: "Hi\r\nBcc: x@y.z" }), env, (async (_u: string, init: RequestInit) => { mail = JSON.parse(init.body as string); return new Response("{}"); }) as unknown as typeof fetch);
  assert.ok(!/[\r\n]/.test(mail.subject));
});

test("the honeypot answers ok without sending", async () => {
  let called = false;
  const res = await handleContact(post({ ...ok, website: "http://spam" }), env, (async () => { called = true; return new Response("{}"); }) as unknown as typeof fetch);
  assert.equal(res.status, 200);
  assert.equal(called, false);
});

test("invalid input, foreign origins and wrong methods are refused", async () => {
  assert.equal((await handleContact(post({ ...ok, email: "nope" }), env)).status, 400);
  assert.equal((await handleContact(post({ ...ok, message: "" }), env)).status, 400);
  assert.equal((await handleContact(post(ok, { origin: "https://evil.example" }), env)).status, 403);
  assert.equal((await handleContact(post("not json"), env)).status, 400);
  assert.equal((await handleContact(new Request("https://mim.studio/api/contact"), env)).status, 405);
});

test("without an API key the endpoint says it is not set up; a failing provider is a 502", async () => {
  assert.equal((await handleContact(post(ok), { ...env, RESEND_API_KEY: undefined })).status, 503);
  assert.equal((await handleContact(post(ok), env, (async () => new Response("no", { status: 500 })) as unknown as typeof fetch)).status, 502);
});
