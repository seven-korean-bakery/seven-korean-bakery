import { getContent } from "@/content";
import type { Locale } from "@/lib/locales";
import { business } from "@/lib/business";
import { SiteHeader } from "@/components/ui/site-header";
import type { ReactNode } from "react";

export function OrderInquiryPage({
  locale,
  testReplay = false,
  launch = false,
  children,
}: {
  locale: Locale;
  testReplay?: boolean;
  launch?: boolean;
  children: ReactNode;
}) {
  const content = getContent(locale);
  const copy = content.orderInquiry;
  return (
    <>
      <a className="skip-link" href="#main-content">
        {content.skipToContent}
      </a>
      <SiteHeader locale={locale} />
      <main id="main-content" className="section-shell inquiry-page">
        <p className="eyebrow">{content.siteTitle}</p>
        <h1>{copy.title}</h1>
        <p className="hero-intro">{copy.intro}</p>
        <p className="inquiry-notice">{copy.notice}</p>
        <aside className="inquiry-unavailable" id="inquiry-unavailable">
          <p>
            {testReplay
              ? copy.replayNotice
              : launch
                ? copy.notice
                : copy.unavailable}
          </p>
          <p>
            {copy.contact}: {business.contact.phone}
          </p>
        </aside>
        {children}
      </main>
    </>
  );
}
