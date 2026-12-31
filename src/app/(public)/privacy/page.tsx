import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/public/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Campus Esports League collects, uses and protects your personal data.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title={
        <>
          Privacy
          <br />
          <span className="text-gradient-brand">policy.</span>
        </>
      }
      description="How CEL collects, uses, stores and protects your personal data when you register, compete and use this website."
      updated="31 December 2026"
      sections={[
        {
          heading: "1. Information we collect",
          paragraphs: [
            "When you register for a season we collect the details needed to run the competition and verify your eligibility as a campus player.",
          ],
          list: [
            "Identity and contact details: full name, email address, phone number, WhatsApp number, campus and matric/student number.",
            "Game details: in-game usernames for each game you enter.",
            "Payment records: amount, reference, status and timestamps from our payment provider (Paystack). We do not store full card details.",
            "Competition data: fixtures, results, evidence screenshots, complaints and disciplinary records.",
            "Technical data: basic device and log information required to keep the site secure.",
          ],
        },
        {
          heading: "2. How we use your information",
          paragraphs: [
            "We use your information to administer the league: confirming slots, generating fixtures and groups, contacting you about matches, resolving complaints, publishing official results and standing records, and keeping an audit trail of administrative actions.",
            "We may also send competition-related notices by email or WhatsApp using the notification preferences we configure for the season.",
          ],
        },
        {
          heading: "3. Payments",
          paragraphs: [
            "Payments are processed by Paystack. Payment verification is performed server-side before your registration is confirmed. Paystack's own privacy policy governs the payment details you submit directly to them.",
          ],
        },
        {
          heading: "4. Public information",
          paragraphs: [
            "Official results, group standings, brackets, championship points and (where published) player display names are visible publicly on the site. Evidence screenshots and private contact details are never shown publicly.",
          ],
        },
        {
          heading: "5. Data retention",
          paragraphs: [
            "Competition records are retained indefinitely as part of the league's historical archive. Seasons are never deleted; personal contact details linked to historical records are retained only as long as needed for league administration and dispute resolution.",
          ],
        },
        {
          heading: "6. Security and access",
          paragraphs: [
            "Access to player data is restricted to authorised administrators through role-based permissions. Important administrative actions are recorded in an audit log. Evidence files are stored separately from public data.",
          ],
        },
        {
          heading: "7. Your choices",
          paragraphs: [
            "You can request a copy of your personal data or ask for corrections. To request deletion of non-essential data, contact the organising team. Some competition records may need to be retained to preserve the integrity of official results.",
          ],
        },
      ]}
      footer={
        <p>
          Questions about this policy?{" "}
          <Link href="/contact" className="font-semibold text-volt underline-offset-4 hover:underline">
            Contact the organising team
          </Link>
          .
        </p>
      }
    />
  );
}
