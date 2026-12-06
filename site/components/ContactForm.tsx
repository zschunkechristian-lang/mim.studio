import { useState, type FormEvent } from "react";

type State = "idle" | "sending" | "sent" | "error";

/** The message form of the contact block. Posts JSON to /api/contact (worker/public.ts), which emails the studio. */
export function ContactForm() {
  const [state, setState] = useState<State>("idle");
  const [error, setError] = useState("");

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (state === "sending") return;
    const form = e.currentTarget;
    const data = new FormData(form);
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: data.get("email"), subject: data.get("subject"), message: data.get("message"), website: data.get("website") }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
      form.reset();
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setState("error");
    }
  };

  return (
    <form className="form" onSubmit={submit} data-state={state}>
      <label className="form__row">
        <span>FROM</span>
        <input type="email" name="email" required placeholder="your@email.com" autoComplete="email" />
      </label>
      <label className="form__row">
        <span>SUBJECT</span>
        <input type="text" name="subject" required maxLength={200} placeholder="I'm curious about something." />
      </label>
      <label className="form__row form__row--message">
        <span>MESSAGE</span>
        <textarea name="message" required maxLength={5000} placeholder="Can you help me figure it out?" />
      </label>
      {/* honeypot: people never see or fill it, bots do */}
      <input className="form__trap" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <div className="form__foot">
        <p className="form__status" role="status">
          {state === "sent" ? "Thank you, your message is on its way." : state === "error" ? `${error} Please write to hi@mim.studio instead.` : ""}
        </p>
        <button type="submit" disabled={state === "sending"}>{state === "sending" ? "SENDING…" : "SUBMIT"}</button>
      </div>
    </form>
  );
}
