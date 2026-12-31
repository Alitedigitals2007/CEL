import type { ReactNode } from "react";
import { PageHero } from "@/components/public/page-hero";

export interface LegalSection {
  heading: string;
  paragraphs: string[];
  list?: string[];
}

export function LegalPage({
  eyebrow,
  title,
  description,
  updated,
  sections,
  footer,
}: {
  eyebrow: string;
  title: ReactNode;
  description: string;
  updated: string;
  sections: LegalSection[];
  footer?: ReactNode;
}) {
  return (
    <>
      <PageHero eyebrow={eyebrow} title={title} description={description}>
        <p className="text-xs font-medium tracking-[0.14em] text-faint uppercase">Last updated: {updated}</p>
      </PageHero>
      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="space-y-5">
          {sections.map((section) => (
            <article key={section.heading} className="panel rounded-2xl p-6 sm:p-7">
              <h2 className="font-display text-xl font-semibold tracking-tight text-ink">
                {section.heading}
              </h2>
              <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted">
                {section.paragraphs.map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))}
              </div>
              {section.list && (
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted">
                  {section.list.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-volt" />
                      {item}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
          {footer && <div className="text-sm leading-relaxed text-muted">{footer}</div>}
        </div>
      </section>
    </>
  );
}
