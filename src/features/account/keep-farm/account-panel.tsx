import { type FormEvent, useState } from "react";
import { useGame } from "@/shared/game/farm-store";
import { supabase } from "@/shared/supabase";
import { Panel } from "@/shared/ui/panel";

const back = () => ({ emailRedirectTo: `${location.origin}/` });

/** Adds an email to the guest account, so the same farm stays. */
async function keepFarm(email: string) {
  const { error } = await supabase.auth.updateUser({ email }, back());
  if (error?.code === "email_exists") return "This email already has a farm. Open it below instead.";
  return error ? "Could not send the email. Try again later." : `We sent a link to ${email}. Open it to keep this farm.`;
}

async function openOtherFarm(email: string) {
  const { error } = await supabase.auth.signInWithOtp({ email, options: { ...back(), shouldCreateUser: false } });
  if (error?.code === "otp_disabled") return "No farm uses this email.";
  return error ? "Could not send the email. Try again later." : `We sent a link to ${email}. Open it to go to that farm.`;
}

function EmailForm({ label, button, send }: { label: string; button: string; send: (email: string) => Promise<string> }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email"));
    setBusy(true);
    setMessage(await send(email));
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="grid gap-2">
      <label className="grid gap-1 text-sm">
        {label}
        <input name="email" type="email" required autoComplete="email" className="min-h-11 rounded-sm border border-strong px-3" />
      </label>
      <button className="btn" disabled={busy}>{button}</button>
      <p role="status" className="text-sm">{message}</p>
    </form>
  );
}

export function AccountPanel({ onClose }: { onClose: () => void }) {
  const { email } = useGame();
  return (
    <Panel title="Your farm" onClose={onClose}>
      {email ? <p className="text-sm">This farm is saved to {email}.</p> : (
        <section className="grid gap-3">
          <p className="text-sm">You play as a guest. This farm lives in this browser only: add an email to keep it.</p>
          <EmailForm label="Your email" button="Keep this farm" send={keepFarm} />
        </section>
      )}
      <section className="grid gap-3">
        <h3 className="micro-label">Already have another farm?</h3>
        {!email && <p className="text-sm">Opening it leaves this guest farm behind for good.</p>}
        <EmailForm label="Email of that farm" button="Send me a link" send={openOtherFarm} />
      </section>
    </Panel>
  );
}
