// The public Worker: serves the static site (dist/client) and handles the contact form at POST /api/contact.
// Everything else goes straight to the static assets. The form mails the studio through Resend
// (https://resend.com); without RESEND_API_KEY the endpoint answers 503 and the form tells the visitor to write an email instead.

export interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> };
  /** secret: Resend API key (`npx wrangler secret put RESEND_API_KEY`) */
  RESEND_API_KEY?: string;
  /** where messages go; default hi@mim.studio */
  CONTACT_TO?: string;
  /** verified sender, e.g. "mim.studio <website@mim.studio>" */
  CONTACT_FROM?: string;
}

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n").trim().slice(0, max) : "");
const oneLine = (v: string) => v.replace(/[\r\n]+/g, " ");
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function handleContact(request: Request, env: Env, fetchImpl: typeof fetch = fetch): Promise<Response> {
  if (request.method !== "POST") return json(405, { error: "Method not allowed." });
  // only the site itself may post (browsers send Origin on POSTs)
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return json(403, { error: "Forbidden." });
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) return json(415, { error: "Unsupported content type." });
  const raw = await request.text();
  if (raw.length > 20_000) return json(413, { error: "Message too long." });

  let body: Record<string, unknown>;
  try { body = JSON.parse(raw); } catch { return json(400, { error: "Invalid request." }); }

  // honeypot: bots fill the hidden field. Pretend it worked.
  if (clean(body.website, 100)) return json(200, { ok: true });

  const email = clean(body.email, 200);
  const subject = oneLine(clean(body.subject, 200));
  const message = clean(body.message, 5000);
  if (!EMAIL.test(email)) return json(400, { error: "Please enter a valid email address." });
  if (!subject || !message) return json(400, { error: "Please fill in the subject and the message." });

  if (!env.RESEND_API_KEY) return json(503, { error: "The contact form is not set up yet." });

  const res = await fetchImpl("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: env.CONTACT_FROM || "mim.studio <website@mim.studio>",
      to: [env.CONTACT_TO || "hi@mim.studio"],
      reply_to: email,
      subject: `[mim.studio] ${subject}`,
      text: `From: ${email}\nSubject: ${subject}\n\n${message}\n`,
      html: `<p><b>From:</b> ${escapeHtml(email)}<br><b>Subject:</b> ${escapeHtml(subject)}</p><p style="white-space:pre-wrap">${escapeHtml(message)}</p>`,
    }),
  });
  if (!res.ok) return json(502, { error: "The message could not be sent." });
  return json(200, { ok: true });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api/contact") return handleContact(request, env);
    return env.ASSETS.fetch(request);
  },
};
