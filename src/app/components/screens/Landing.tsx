import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowRight, BriefcaseBusiness, Coffee, House, Loader2, Shield } from "lucide-react";
import { api } from "../../lib/api";
import { isInvestorDemo } from "../../lib/demo";
import { notify } from "../../lib/notify";

const spendingExamples = [
  {
    label: "Daily spending",
    icon: Coffee,
    description: "See how small purchases, travel, and outings add up over the month.",
    rows: [
      { title: "Chai and samosa", category: "Food", amount: "₹60" },
      { title: "Metro to work", category: "Travel", amount: "₹45" },
      { title: "Saturday movie", category: "Entertainment", amount: "₹450" },
    ],
  },
  {
    label: "Household",
    icon: House,
    description: "Give regular household costs their own categories so they’re easy to find.",
    rows: [
      { title: "Weekly vegetables", category: "Grocery", amount: "₹780" },
      { title: "Monthly rent", category: "Rent", amount: "₹15,000" },
      { title: "School fees", category: "Tuition", amount: "₹3,200" },
    ],
  },
  {
    label: "Work expenses",
    icon: BriefcaseBusiness,
    description: "Keep the spending category and mark business purchases separately from personal ones.",
    rows: [
      { title: "Cab to a client meeting", category: "Travel", amount: "₹420" },
      { title: "Lunch with a client", category: "Food", amount: "₹960" },
      { title: "Printer supplies", category: "Shopping", amount: "₹1,250" },
    ],
  },
];

export function Landing() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [exampleIndex, setExampleIndex] = useState(0);
  const example = spendingExamples[exampleIndex];
  const [cooldown, setCooldown] = useState(0);
  const [name, setName] = useState("");
  const [email, setEmail] = useState(isInvestorDemo ? "investor@livesync.app" : "");
  const [password, setPassword] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const formRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const friendly = (m: string) =>
    /rate limit|too many|429/i.test(m) ? "Too many attempts. Please wait a few minutes and try again."
    : /invalid login credentials/i.test(m) ? "Email or password is incorrect."
    : /email not confirmed/i.test(m) ? "Please verify your email before signing in."
    : m || "Something went wrong";

  const canSubmit = mode === "forgot"
    ? /^\S+@\S+\.\S+$/.test(email.trim()) && cooldown === 0
    : mode === "signup"
    ? !!email && password.length >= 8 && agreeTerms
    : !!email && !!password;

  const submit = async () => {
    setErr(null);
    setSuccess(null);
    setLoading(true);
    try {
      if (mode === "forgot") {
        await api.resetPassword(email);
        setSuccess("If an account exists for this email, a reset link is on its way. Check your inbox and spam folder, then open the link on this phone.");
        notify.success("Reset link sent", "Open it on this phone to set a new password.");
        setCooldown(60);
        return;
      }
      if (mode === "signup") {
        await api.signup(email, password, name || email.split("@")[0]);
        await api.signin(email, password);
        setSuccess("Welcome aboard!");
        notify.success("Welcome aboard!");
      } else {
        await api.signin(email, password);
        setSuccess("Signed in!");
      }
      setTimeout(() => navigate("/", { replace: true }), 500);
    } catch (e: any) {
      const msg = friendly(e.message || "");
      setErr(msg);
      notify.error(mode === "signup" ? "Could not create account" : mode === "forgot" ? "Could not send reset link" : "Could not sign in", msg);
    } finally {
      setLoading(false);
    }
  };

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const openSignup = () => {
    setMode(isInvestorDemo ? "signin" : "signup");
    setErr(null);
    setSuccess(null);
    scrollToForm();
  };

  return (
    <div className="flex-1 overflow-y-auto bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur-lg">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
          <span className="flex items-center gap-2.5 text-sm font-bold">
            <span aria-hidden="true" className="grid size-8 place-items-center rounded-xl bg-emerald-300 text-lg font-black text-emerald-950">L</span>
            LiveSync AI
          </span>
          <button type="button" onClick={() => { setMode("signin"); setErr(null); setSuccess(null); scrollToForm(); }} className="rounded-full border border-border px-4 py-2 text-sm font-semibold">
            Sign in
          </button>
        </div>
      </header>

      <section className="bg-[#102820] text-[#f2f8ed]">
        <div className="mx-auto grid max-w-5xl gap-9 px-5 py-12 md:grid-cols-2 md:items-center md:gap-12 md:px-8 md:py-20">
          <div>
            <p className="text-sm font-semibold text-[#a7edbf]">AI-assisted expense tracking</p>
            <h1 className="display-tight mt-4 text-[clamp(2.55rem,6vw,4.5rem)] font-bold leading-[1.04]">
              Know where every rupee goes.
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-[#c4d9cc]">
              Track a ₹60 snack, a weekend outing, or a client cab. Speak an expense or scan a receipt, then review the details and category before you save.
            </p>
            <button type="button" onClick={openSignup} className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#b5f4c3] px-5 py-3 text-sm font-bold text-[#102820] hover:bg-white">
              {isInvestorDemo ? "Open investor demo" : "Start tracking"} <ArrowRight aria-hidden="true" className="size-4" />
            </button>
          </div>

          <section aria-labelledby="spending-example" className="rounded-3xl border border-white/15 bg-[#19392e] p-4 sm:p-6">
            <h2 id="spending-example" className="text-xl font-semibold">Explore sample expenses</h2>
            <div role="group" aria-label="Spending examples" className="mt-4 flex flex-wrap gap-2">
              {spendingExamples.map(({ label, icon: Icon }, index) => (
                <button key={label} type="button" aria-pressed={exampleIndex === index} onClick={() => setExampleIndex(index)} className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${exampleIndex === index ? "border-[#b5f4c3] bg-[#b5f4c3] text-[#102820]" : "border-white/30 text-white hover:bg-white/10"}`}>
                  <Icon aria-hidden="true" className="size-3.5" /> {label}
                </button>
              ))}
            </div>
            <div aria-live="polite">
              <p className="mt-4 text-sm leading-relaxed text-[#c4d9cc]">{example.description}</p>
              <ul className="mt-4 divide-y divide-white/15 overflow-hidden rounded-2xl bg-[#102820] px-4">
                {example.rows.map(({ title, category, amount }) => (
                  <li key={title} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-semibold">{title}</p>
                      <p className="mt-0.5 text-xs text-[#a7edbf]">{category}{exampleIndex === 2 && " · Business"}</p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold tabular-nums">{amount}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-10 md:px-8 md:py-14">
        <h2 className="display-tight text-2xl font-bold md:text-3xl">From a receipt to your monthly breakdown</h2>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          <article className="rounded-2xl border border-border bg-card p-5">
            <h3 className="font-bold">Capture the details</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Enter an expense yourself, dictate it, or scan a receipt. Review the merchant, amount, and date before saving.</p>
          </article>
          <article className="rounded-2xl border border-border bg-card p-5">
            <h3 className="font-bold">Put it in the right category</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Keep snacks under Food and movie tickets under Entertainment. Edit the category when the suggestion misses.</p>
          </article>
          <article className="rounded-2xl border border-border bg-card p-5">
            <h3 className="font-bold">See what adds up</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Search by merchant, note, or category in Activity. Switch to the visual breakdown to see where your money went that month.</p>
          </article>
        </div>
      </section>

      {/* ── Auth ────────────────────────────────────────────────── */}
      <section ref={formRef} id="landing-form" className="mx-auto max-w-lg px-5 pb-10">
        <div className="rounded-3xl border border-border bg-card p-6 shadow-[var(--shadow-card)]">
          {!isInvestorDemo && mode !== "forgot" && (
            <div className="relative mb-6 grid grid-cols-2 rounded-full bg-slate-100 p-1">
              <span
                className="absolute inset-y-1 w-[calc(50%-4px)] rounded-full bg-card shadow-sm transition-transform duration-300"
                style={{ transform: mode === "signup" ? "translateX(100%)" : "none", transitionTimingFunction: "var(--ease-out)" }}
              />
              {(["signin", "signup"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => { setMode(m); setErr(null); setSuccess(null); }}
                  className={`relative z-10 rounded-full py-2.5 text-[13.5px] font-semibold transition-colors ${mode === m ? "text-slate-900" : "text-slate-500"}`}
                >
                  {m === "signin" ? "Sign In" : "Create Account"}
                </button>
              ))}
            </div>
          )}

          <h2 className="display-tight text-2xl font-bold text-slate-900">
            {isInvestorDemo ? "Investor demo" : mode === "signup" ? "Create your account" : mode === "forgot" ? "Reset your password" : "Welcome back"}
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {isInvestorDemo ? "Explore a sample financial profile — no real data." : mode === "signup" ? "Create an account to start tracking your expenses." : mode === "forgot" ? "Enter your email and we'll send you a link to choose a new password." : "Sign in to view your expenses."}
          </p>

          <div className="mt-5 space-y-4">
            {mode === "signup" && <Field label="Name" value={name} onChange={setName} placeholder="Aarav Sharma" />}
            <Field label="Email address" value={email} onChange={setEmail} placeholder="you@example.com" type="email" />
            {mode !== "forgot" && <Field label="Password" value={password} onChange={setPassword} placeholder="Min 8 characters" type="password" />}
            {mode === "signin" && !isInvestorDemo && (
              <div className="-mt-1 text-right">
                <button type="button" onClick={() => { setMode("forgot"); setErr(null); setSuccess(null); }} className="text-[13px] font-semibold text-slate-700">
                  Forgot password?
                </button>
              </div>
            )}
          </div>

          {mode === "signup" && (
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={agreeTerms}
                  onChange={(event) => setAgreeTerms(event.target.checked)}
                  aria-describedby="signup-policies"
                  className="size-4 shrink-0 accent-primary"
                />
                <span>I agree to the terms and privacy policy</span>
              </label>
              <div id="signup-policies" className="flex flex-wrap gap-x-3">
                <Link to="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold text-foreground underline">
                  Terms &amp; Conditions
                </Link>
                <Link to="/privacy-policy" target="_blank" rel="noopener noreferrer" className="font-semibold text-foreground underline">
                  Privacy Policy
                </Link>
              </div>
            </div>
          )}

          {err && <div role="alert" className="ls-rise mt-4 rounded-2xl border border-rose-100 bg-rose-50 p-3 text-xs leading-relaxed text-rose-600">{err}</div>}
          {success && <div role="status" className="ls-rise mt-4 rounded-2xl border border-emerald-100 bg-emerald-50 p-3 text-xs text-emerald-700">{success}</div>}

          <button
            onClick={submit}
            disabled={loading || !canSubmit}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {loading && <Loader2 className="size-4 animate-spin" />}
            {loading
              ? mode === "signup" ? "Creating account…" : "Signing in…"
              : isInvestorDemo ? "Open investor demo"
              : mode === "signup" ? "Create account"
              : mode === "forgot" ? (cooldown > 0 ? `Resend in ${cooldown}s` : success ? "Resend link" : "Send reset link")
              : "Continue to LiveSync"}
          </button>

          {!isInvestorDemo && mode === "forgot" && (
            <button type="button" onClick={() => { setMode("signin"); setErr(null); setSuccess(null); }} className="mt-4 w-full text-center text-[13px] text-muted-foreground">
              Remembered it? <span className="font-semibold text-slate-900">Back to sign in</span>
            </button>
          )}
          {!isInvestorDemo && mode !== "forgot" && (
            <button
              type="button"
              onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setErr(null); setSuccess(null); }}
              className="mt-4 w-full text-center text-[13px] text-muted-foreground"
            >
              {mode === "signup" ? "Already have an account? " : "Don't have an account? "}
              <span className="font-semibold text-slate-900">{mode === "signup" ? "Sign in" : "Sign up"}</span>
            </button>
          )}

          <p className="mt-5 flex items-center justify-center gap-1.5 text-[11.5px] text-slate-400">
            <Shield className="size-3" /> Secured by bank-grade encryption · Read-only access
          </p>
        </div>
        <p className="mt-4 px-4 text-center text-[11.5px] leading-relaxed text-slate-400">
          By continuing, you agree to our Terms and Privacy Policy. We'll never ask for your UPI PIN or OTP.
        </p>
      </section>

      {/* ── Footer ──────────────────────────────────────────────── */}
      <footer className="px-5 pb-10 text-center">
        <div className="mb-4 flex items-center justify-center gap-4 text-xs text-muted-foreground">
          <button type="button" onClick={() => navigate("/privacy-policy")}>Privacy</button>
          <button type="button" onClick={() => navigate("/terms")}>Terms</button>
          <button type="button" onClick={() => navigate("/contact")}>Support</button>
        </div>
        <p className="text-[11.5px] text-slate-400">© {new Date().getFullYear()} LiveSync AI · Made with care in India</p>
      </footer>
    </div>
  );
}

// ── Shared field component ────────────────────────────────────────
function Field({ label, value, onChange, placeholder, type = "text" }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <label className="block">
      <span className="text-[13px] font-semibold text-slate-700">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={type === "password" ? "current-password" : type === "email" ? "email" : "off"}
        className="mt-1.5 w-full rounded-xl border border-border bg-card px-4 py-3 text-[14.5px] text-slate-900 outline-none placeholder:text-slate-400"
      />
    </label>
  );
}
