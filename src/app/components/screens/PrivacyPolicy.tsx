import { Shield, Mail } from "lucide-react";
import { Header, Screen } from "../Shell";

/**
 * In-app copy of the public policy at https://justuse890-maker.github.io/livesync/privacy.html.
 * Keep the two in step: Play Store reviewers compare them, and both must describe what the app really does.
 */
const LAST_UPDATED = "12 December 2026";
const APP_NAME = "LiveSync AI";
const COMPANY = "LiveSync Technologies";
const CONTACT_EMAIL = "niteshjha.uiux@yahoo.com";
const ONLINE_URL = "https://justuse890-maker.github.io/livesync/privacy.html";

export function PrivacyPolicy({ onBack }: { onBack: () => void }) {
  return (
    <>
      <Header title="Privacy Policy" subtitle={`Last updated · ${LAST_UPDATED}`} showBack onBack={onBack} right={<div className="size-8" />} />
      <Screen>
        <div className="px-5 pt-4 pb-8 space-y-4">
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="mb-2 flex items-center gap-2">
              <Shield className="size-5" aria-hidden />
              <span className="text-sm" style={{ fontWeight: 700 }}>In short</span>
            </div>
            <p className="text-[13px] leading-relaxed text-foreground">
              Your money data is stored only on your phone. We don't collect it, see it, sell it or use it for ads. We hold only what's needed to sign you in. AI features are optional, use your own AI key, and are your responsibility.
            </p>
          </div>

          <Section title="1. Who we are">
            <P>{APP_NAME} is a personal money tracking app made by {COMPANY}, India. For any privacy question or request, write to <B>{CONTACT_EMAIL}</B>.</P>
          </Section>

          <Section title="2. Information that stays on your phone">
            <P>Everything you enter or scan is saved in the app's private storage on your device and is not sent to us. This includes:</P>
            <L items={[
              "Transactions, income, expenses, categories, budgets and notes",
              "Card details you enter (bank, card name, last four digits, limits and due dates). We never ask for full card numbers, CVV, PIN or OTP",
              "Goals, savings and where you keep them, investments, SIPs, gold, property and net worth",
              "Loans, EMIs, chit funds, insurance policies and premiums",
              "Split groups, the names of friends you add, and shared expenses",
              "Bills, reminders, household staff and society records",
              "Documents and photos you scan. Bill scanning runs on your phone",
              "Rules and choices you set, such as the category to use for a merchant, and how entries are counted (refunds, card bill payments and split payments)",
            ]} />
            <P>Insights and alerts, such as spending that is above your usual, are worked out on your phone from these records. Nothing is sent to us to produce them.</P>
            <P>Uninstalling the app deletes this data from your phone. To keep a copy, use one of the optional backups in section 5.</P>
          </Section>

          <Section title="3. Information we collect">
            <L items={[
              <><B>Account information:</B> your name, email address and password (stored securely as a hash by our sign-in provider), or your Google account email if you sign in with Google. Used only to sign you in and keep your account secure.</>,
              <><B>Plan status:</B> whether you are on the free or a paid plan, and its dates.</>,
              <><B>Feedback you choose to send:</B> the message and your email, so we can reply.</>,
            ]} />
            <P>We do not collect your contacts, location, SMS messages, call logs, advertising identifiers or usage analytics. The app does not track which screens you use.</P>
            <P><B>Older app versions:</B> versions before 2.4 also saved a copy of entries online. Current versions keep everything on the phone. You can erase any such older copy from Privacy and data, and it is erased when you delete your account.</P>
          </Section>

          <Section title="4. Permissions the app may ask for">
            <L items={[
              <><B>Camera:</B> only when you choose to scan a bill or document. Images stay on your phone.</>,
              <><B>Microphone:</B> only when you choose to add an entry by voice.</>,
              <><B>Photos:</B> only when you pick a bill or document image to scan.</>,
              <><B>Notifications:</B> to remind you of bills, EMIs and premiums. Reminders are scheduled on your phone.</>,
            ]} />
            <P>You can refuse or turn off any permission in your phone's settings. The rest of the app keeps working.</P>
          </Section>

          <Section title="5. Optional backups">
            <P>Both backups are used only when you choose, and both are encrypted on your phone before they leave it.</P>
            <P><B>Backup file:</B> you choose a password and the app makes an encrypted file. You decide where to keep it, for example your own Google Drive, email or another phone. We never receive the file or the password. The service you save it with handles it under its own terms. Without the password, only the date the file was made and how many records of each type it holds can be read.</P>
            <P><B>Cloud Backup:</B> the app saves an encrypted copy to <B>your own Google Drive</B>, locked with a passphrase you choose.</P>
            <P>We cannot open either backup and we do not keep your password or passphrase. If you lose it, the backup cannot be recovered. Document attachments are not included. Restoring adds the backup to the phone and does not delete what is already there.</P>
          </Section>

          <Section title="6. AI features are your choice and your responsibility">
            <P>AI features are off by default. To use them you add your own API key from an AI provider you choose (for example Google, OpenAI, Anthropic or Groq) and accept the AI terms.</P>
            <L items={[
              "Your questions, and any figures or merchant names you choose to include, go directly from your phone to that provider using your key. LiveSync runs no AI service and never receives your key or your questions.",
              "That provider's own terms and privacy policy apply to what you send. Read them before use.",
              "What you share with an AI, and how you use its answers, is your responsibility. Never include passwords, OTPs, full card or account numbers, or UPI PINs.",
              "AI answers can be wrong and are not financial, tax or legal advice.",
            ]} />
          </Section>

          <Section title="7. Family sharing (only when you choose)">
            <P>You can share a read-only view of chosen parts of your data with a family member. This happens only when you tap Share and choose what to include.</P>
            <L items={[
              "The app creates a file encrypted with a one-time code. You send the file yourself (for example on WhatsApp) and tell the code separately. Only someone with both can open it.",
              "No server is involved and we never receive the file or the code.",
              "Your email, documents, notes, settings and AI keys are never included.",
              "The view stops opening after the expiry you choose. A file already sent cannot be recalled, so share only with people you trust. The person who receives it can remove it at any time.",
            ]} />
          </Section>

          <Section title="8. How we use and share information">
            <P>We use account information only for sign-in, your plan, support and security. We do not sell personal information, show ads, or share your information with advertisers. Sign-in and account records are hosted by our service provider (Supabase), which processes them on our behalf. We may disclose information if required by law.</P>
          </Section>

          <Section title="9. Security">
            <P>Account data is sent over encrypted connections (HTTPS). Your money data is kept in the app's private storage on your phone; keep your phone locked and turn on the fingerprint lock in Security settings. No storage is completely secure, but keeping your data on your device means we hold very little that could be exposed.</P>
          </Section>

          <Section title="10. How long we keep information">
            <P>We keep account information while your account is open. When you delete your account, we delete your account record, plan status, feedback and any older online copy of your entries, and the app erases the data on that phone. We keep only what the law requires, for a limited time.</P>
          </Section>

          <Section title="11. Your rights">
            <P>Under India's Digital Personal Data Protection Act, 2023, you can ask to access, correct or delete your personal data, withdraw consent, and raise a grievance. Delete your account in Data safety and account, or email <B>{CONTACT_EMAIL}</B>. We aim to reply within 7 business days.</P>
          </Section>

          <Section title="12. Children">
            <P>{APP_NAME} is meant for people aged 18 and over. We do not knowingly collect information from children. If you think a child has created an account, contact us and we will delete it.</P>
          </Section>

          <Section title="13. Changes to this policy">
            <P>If we change this policy, we will update the date above and, for important changes, tell you in the app.</P>
          </Section>

          <Section title="14. Contact">
            <P>{COMPANY}, Mumbai, Maharashtra, India</P>
            <a href={`mailto:${CONTACT_EMAIL}`} className="mt-1 flex min-h-11 items-center gap-2 text-[13px] text-foreground" style={{ fontWeight: 600 }}>
              <Mail className="size-4" aria-hidden /> {CONTACT_EMAIL}
            </a>
            <P>This policy is also online at <a href={ONLINE_URL} target="_blank" rel="noreferrer" className="underline underline-offset-2">{ONLINE_URL.replace("https://", "")}</a>.</P>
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
