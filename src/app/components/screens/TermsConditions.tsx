import { Scale, Mail } from "lucide-react";
import { Header, Screen } from "../Shell";

/**
 * In-app copy of the public terms at https://justuse890-maker.github.io/livesync/terms.html.
 * Keep the two in step.
 */
const LAST_UPDATED = "12 December 2026";
const APP_NAME = "LiveSync AI";
const COMPANY = "LiveSync Technologies";
const CONTACT_EMAIL = "niteshjha.uiux@yahoo.com";
const ONLINE_URL = "https://justuse890-maker.github.io/livesync/terms.html";

export function TermsConditions({ onBack }: { onBack: () => void }) {
  return (
    <>
      <Header title="Terms & Conditions" subtitle={`Last updated · ${LAST_UPDATED}`} showBack onBack={onBack} right={<div className="size-8" />} />
      <Screen>
        <div className="px-5 pt-4 pb-8 space-y-4">
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="mb-2 flex items-center gap-2">
              <Scale className="size-5" aria-hidden />
              <span className="text-sm" style={{ fontWeight: 700 }}>Terms of service</span>
            </div>
            <p className="text-[13px] leading-relaxed text-foreground">
              These terms apply when you use {APP_NAME}, made by {COMPANY}. By using the app you agree to them. If you don't agree, please don't use the app.
            </p>
          </div>

          <Section title="1. Who can use the app">
            <P>You must be 18 or older and able to enter a contract under Indian law. You are responsible for keeping your account and phone secure.</P>
          </Section>

          <Section title="2. What the app is">
            <P>{APP_NAME} is a personal record-keeping tool. It helps you note and organise your own money information. It is <B>not</B> a bank, lender, payment app, broker, insurer or financial adviser. It does not move money, make payments, buy investments or connect to your bank.</P>
          </Section>

          <Section title="3. Your data and your responsibility">
            <L items={[
              "Your money data is stored on your phone. You are responsible for what you enter and for keeping a backup. The app offers a password-locked backup file and Cloud Backup. Keep the file and its password safe: we cannot open a backup or reset its password. If you uninstall the app or lose your phone without a backup, we cannot recover the data.",
              "Figures such as safe to spend, net worth, warnings, above-usual spending alerts and estimates are worked out only from what you enter. They are guides, not guarantees.",
              "The app tries not to count the same money twice, for example by taking refunds off the purchase they belong to and leaving out card bill payments when the card purchases are already recorded. These are best guesses from what you enter. Check them, and change how any entry is counted if needed.",
              "Files you save or send outside the app, such as backup files and family view files, are in your control. Send them only to places and people you trust. We cannot recall or delete a file once it has left the app.",
              "Information in the app is general and not personal financial, tax, legal or investment advice. Speak to a qualified professional before major decisions.",
            ]} />
          </Section>

          <Section title="4. AI features">
            <P>AI features are optional and work only with your own API key from a provider you choose. Your requests go directly to that provider under its terms. You are responsible for what you share with the AI and how you use its answers. AI answers may be inaccurate. LiveSync is not responsible for AI providers or their outputs.</P>
          </Section>

          <Section title="5. Plans and payments">
            <P>Some features may need a paid plan. The price and what's included are shown in the app before you pay. Any refunds follow the rules of the store or payment method you used, and applicable law.</P>
          </Section>

          <Section title="6. Acceptable use">
            <P>Don't misuse the app: no attempts to break its security, copy or resell it, or use it for anything unlawful.</P>
          </Section>

          <Section title="7. Limitation of liability">
            <P>The app is provided "as is". To the extent the law allows, {COMPANY} is not liable for indirect or consequential losses, or for decisions you make based on the app, including missed payments, late fees or investment results. Nothing in these terms limits rights you have under consumer law that cannot be excluded.</P>
          </Section>

          <Section title="8. Ending your use">
            <P>You can stop using the app and delete your account at any time from Data safety and account. We may suspend accounts that break these terms.</P>
          </Section>

          <Section title="9. Changes">
            <P>We may update these terms. We will change the date above and tell you in the app about important changes. Continuing to use the app means you accept the updated terms.</P>
          </Section>

          <Section title="10. Governing law">
            <P>These terms are governed by the laws of India. Disputes are subject to the courts of Mumbai, Maharashtra.</P>
          </Section>

          <Section title="11. Contact">
            <a href={`mailto:${CONTACT_EMAIL}`} className="flex min-h-11 items-center gap-2 text-[13px] text-foreground" style={{ fontWeight: 600 }}>
              <Mail className="size-4" aria-hidden /> {CONTACT_EMAIL}
            </a>
            <P>These terms are also online at <a href={ONLINE_URL} target="_blank" rel="noreferrer" className="underline underline-offset-2">{ONLINE_URL.replace("https://", "")}</a>.</P>
          </Section>

          <div className="text-center text-xs text-muted-foreground">© {new Date().getFullYear()} {COMPANY}. All rights reserved.</div>
        </div>
      </Screen>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <h2 className="mb-2 text-sm" style={{ fontWeight: 700, lineHeight: 1.4 }}>{title}</h2>
      {children}
    </div>
  );
}

function P({ children }: { children: React.ReactNode }) {
  return <p className="mb-1.5 text-[13px] leading-relaxed text-muted-foreground">{children}</p>;
}

function L({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="mb-1.5 list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-muted-foreground">
      {items.map((it, i) => <li key={i}>{it}</li>)}
    </ul>
  );
}

function B({ children }: { children: React.ReactNode }) {
  return <span className="text-foreground" style={{ fontWeight: 600 }}>{children}</span>;
}
