import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/public/legal-page";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "The terms that govern registration, participation and use of the Campus Esports League website and competitions.",
};

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title={
        <>
          Terms &
          <br />
          <span className="text-gradient-volt">conditions.</span>
        </>
      }
      description="These terms govern your use of the CEL website and your participation in CEL competitions. By registering or using the site you agree to them."
      updated="31 December 2026"
      sections={[
        {
          heading: "1. Registration and eligibility",
          paragraphs: [
            "You must be a currently enrolled campus student to compete. You agree to provide accurate, current information and to keep your profile details up to date.",
            "One player profile per person per season. Duplicate profiles, impersonation or misrepresenting your campus or identity may lead to immediate disqualification.",
          ],
        },
        {
          heading: "2. Entry fees and slots",
          paragraphs: [
            "Entry fees are charged per game and shown during registration. A slot is only allocated after payment has been verified server-side.",
            "Unpaid reservations expire after the reservation window. Entry fees are non-refundable once a season has started, except where a game is cancelled by the organisers.",
          ],
        },
        {
          heading: "3. Competition rules",
          paragraphs: [
            "Participation is subject to the CEL competition rules, including the competition format, daily deadlines, compulsory evidence, result approval and complaints procedure published on this site.",
            "The backend enforces competition rules. The Competition Manager and designated managers make final rulings on disputes in line with the published rules.",
          ],
        },
        {
          heading: "4. Fair play",
          paragraphs: [
            "The following are prohibited: cheating, hacks, third-party software, account sharing, match-fixing, collusion, abusive behaviour and falsifying evidence.",
          ],
          list: [
            "Match forfeiture and point deductions",
            "Disqualification from the season and forfeiture of championship points",
            "Temporary or permanent ban from future CEL seasons",
            "Referral to campus authorities for serious misconduct",
          ],
        },
        {
          heading: "5. Evidence and results",
          paragraphs: [
            "Results are only official once approved. Pending or disputed results do not appear publicly and do not count toward standings. Administrative adjustments (walkovers, administrative 0–0 draws, point deductions) are recorded with an audit trail.",
          ],
        },
        {
          heading: "6. Championships and awards",
          paragraphs: [
            "The Overall Championship requires competing in at least the minimum number of games configured for the season. Overall Score is calculated as total championship points divided by games entered. Tie-breakers are published in the rules.",
          ],
        },
        {
          heading: "7. Changes and availability",
          paragraphs: [
            "The organisers may update competition rules between seasons and may reasonably amend the site, schedule or format where necessary. Material changes affecting a live season will be announced to participants.",
            "We aim to keep the site available but do not guarantee uninterrupted service.",
          ],
        },
        {
          heading: "8. Limitation of liability",
          paragraphs: [
            "CEL is an independent campus competition. We are not affiliated with or endorsed by the publishers of eFootball, Dream League Soccer, Call of Duty Mobile, Free Fire or Paystack. All game titles and trademarks belong to their respective owners.",
            "To the extent permitted by law, the organisers are not liable for indirect or consequential loss arising from participation or use of the website.",
          ],
        },
        {
          heading: "9. Contact",
          paragraphs: [
            "Questions about these terms should be sent to the organising team through the contact page.",
          ],
        },
      ]}
      footer={
        <p>
          See also our{" "}
          <Link href="/privacy" className="font-semibold text-volt underline-offset-4 hover:underline">
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link href="/rules" className="font-semibold text-volt underline-offset-4 hover:underline">
            Competition Rules
          </Link>
          .
        </p>
      }
    />
  );
}
