import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/public/page-hero";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Answers to common questions about CEL registration, fixtures, evidence, complaints and the Overall Championship.",
};

const FAQS = [
  {
    q: "What is the Campus Esports League?",
    a: "CEL is a season-based, multi-game esports competition for campus players. Each season features several games — eFootball, Dream League Soccer, Call of Duty Mobile and Free Fire by default — each with its own group stage and knockout bracket, plus an Overall Championship for players who compete across multiple games.",
  },
  {
    q: "How much does it cost to enter?",
    a: "Each game has its own entry fee — ₦500 per game by default. You only pay for the games you choose. Payment is processed securely through Paystack and your slot is confirmed only after payment is verified.",
  },
  {
    q: "Can I enter more than one game?",
    a: "Yes — and we encourage it. You can enter as many games as you play. To be eligible for the Overall Championship you must enter and compete in at least two games.",
  },
  {
    q: "How are fixtures released?",
    a: "Fixtures are released daily at 8:00 PM West Africa Time during the group stage. You play the fixtures released for that day and must submit evidence before the 10:00 PM deadline.",
  },
  {
    q: "How many matches can I play in a day?",
    a: "At most five matches per participant per day across all games. The fixture generator enforces this limit automatically.",
  },
  {
    q: "What evidence do I need to submit?",
    a: "A clear screenshot of the final score screen for the match. Evidence is compulsory for every match. Results submitted without valid evidence cannot be approved.",
  },
  {
    q: "What happens if my opponent doesn't respond?",
    a: "When you submit a result with evidence, your opponent is expected to confirm. If they do not respond and no complaint is filed, the result auto-approves at 10:00 PM WAT.",
  },
  {
    q: "What if neither player submits a result?",
    a: "The match is recorded as an administrative 0–0 draw and no points are awarded to either player.",
  },
  {
    q: "How does the Overall Championship work?",
    a: "Every knockout placement earns championship points in that game (1st = 100, 2nd = 90, 3rd = 80, and so on). Your Overall Score is the sum of your championship points across all entered games divided by the number of games you entered. You need at least two games to qualify.",
  },
  {
    q: "What happens if a player disconnects?",
    a: "If a disconnection happens before the match is decided, the match is replayed from the start. Each player gets up to two reconnection retries; after that the Results Manager decides based on the evidence.",
  },
  {
    q: "How do I file a complaint?",
    a: "Complaints are filed through your player portal against a submitted result or a no-show, before the daily deadline or the complaint window closes. Filing a complaint pauses auto-approval until the Complaint Manager rules on it.",
  },
  {
    q: "Do old seasons stay online?",
    a: "Yes. Seasons are never deleted. Completed and archived seasons keep their results, brackets, champions and championship points so the league builds a permanent history.",
  },
];

export default function FaqPage() {
  return (
    <>
      <PageHero
        eyebrow="Help centre"
        title={
          <>
            Questions,
            <br />
            <span className="text-gradient-brand">answered.</span>
          </>
        }
        description="Everything you need to know about registering, playing your fixtures, submitting evidence and chasing the Overall Championship."
      />

      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <Accordion type="single" collapsible className="space-y-3">
          {FAQS.map((item, index) => (
            <AccordionItem key={item.q} value={`faq-${index}`}>
              <AccordionTrigger>{item.q}</AccordionTrigger>
              <AccordionContent>{item.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-line bg-white/[0.02] p-6 sm:flex-row sm:items-center">
          <div>
            <p className="font-display text-lg font-semibold text-ink">Still need help?</p>
            <p className="mt-1 text-sm text-muted">
              The organising team can help with registration, payments and match issues.
            </p>
          </div>
          <Button asChild variant="secondary">
            <Link href="/contact">Contact us</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
