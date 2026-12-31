import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Mail, MapPin, MessageCircle, Phone, ShieldAlert } from "lucide-react";
import { PageHero } from "@/components/public/page-hero";
import { Reveal } from "@/components/motion/reveal";
import { getFeaturedSeasonView } from "@/lib/seasons/page-data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact",
  description: "Reach the CEL organising team for registration help, payment issues, match complaints and partnerships.",
};

export default async function ContactPage() {
  const view = await getFeaturedSeasonView();
  const ops = view?.config.operations;
  const email = ops?.supportEmail || "support@campusel.gg";
  const phone = ops?.supportPhone || "";
  const whatsapp = ops?.whatsappGroupUrl || "";
  const organiser = ops?.organiser || "Campus Esports League Organising Committee";

  const channels = [
    {
      icon: Mail,
      title: "Email support",
      body: "Registration, payments, evidence and general enquiries. We reply within 24 hours on competition days.",
      action: { label: email, href: `mailto:${email}` },
    },
    {
      icon: MessageCircle,
      title: "WhatsApp community",
      body: "Fixture reminders, match coordination and quick answers. Verified players are added after payment confirmation.",
      action: whatsapp
        ? { label: "Join the WhatsApp group", href: whatsapp }
        : { label: "Link shared after registration", href: null },
    },
    {
      icon: Phone,
      title: "Phone / SMS",
      body: phone
        ? "For urgent match-day issues only."
        : "Phone support details will be published when registration opens for the season.",
      action: phone ? { label: phone, href: `tel:${phone.replace(/\s+/g, "")}` } : null,
    },
  ];

  return (
    <>
      <PageHero
        eyebrow="Contact"
        title={
          <>
            Talk to the
            <br />
            <span className="text-gradient-brand">organising team.</span>
          </>
        }
        description="Questions about registration, payments or a match decision? Reach the team through the channels below."
      />

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid gap-5 lg:grid-cols-3">
          {channels.map((channel, index) => {
            const Icon = channel.icon;
            return (
              <Reveal key={channel.title} delay={index * 0.06}>
                <div className="panel flex h-full flex-col rounded-3xl p-6">
                  <span className="flex size-11 items-center justify-center rounded-2xl border border-line bg-white/[0.04] text-volt">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <h2 className="font-display mt-4 text-xl font-semibold tracking-tight text-ink">
                    {channel.title}
                  </h2>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{channel.body}</p>
                  {channel.action &&
                    (channel.action.href ? (
                      <a
                        href={channel.action.href}
                        target={channel.action.href.startsWith("http") ? "_blank" : undefined}
                        rel="noreferrer"
                        className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-volt underline-offset-4 hover:underline"
                      >
                        {channel.action.label}
                      </a>
                    ) : (
                      <p className="mt-5 text-sm font-medium text-faint">{channel.action.label}</p>
                    ))}
                </div>
              </Reveal>
            );
          })}
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="panel rounded-3xl p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-line bg-white/[0.04] text-volt">
                <ShieldAlert className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-xl font-semibold tracking-tight text-ink">
                  Match complaints follow the official process
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Result disputes, no-shows and rule violations must be filed through the official
                  complaint process before the daily deadline — not by email or WhatsApp. Filing a
                  complaint pauses auto-approval until the Complaint Manager rules on it.
                </p>
                <Link
                  href="/rules#complaints"
                  className="mt-4 inline-flex text-sm font-semibold text-volt underline-offset-4 hover:underline"
                >
                  Read the complaints procedure →
                </Link>
              </div>
            </div>
          </div>

          <div className="panel rounded-3xl p-6 sm:p-8">
            <h2 className="font-display text-lg font-semibold text-ink">Organised by</h2>
            <p className="mt-2 text-sm font-medium text-ink/85">{organiser}</p>
            <ul className="mt-4 space-y-2.5 text-sm text-muted">
              <li className="flex items-center gap-2.5">
                <MapPin className="size-4 text-volt" aria-hidden="true" /> Campus Esports League
              </li>
              <li className="flex items-center gap-2.5">
                <Clock className="size-4 text-volt" aria-hidden="true" /> Support hours: 9:00 AM – 10:00 PM WAT
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="size-4 text-volt" aria-hidden="true" /> {email}
              </li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
