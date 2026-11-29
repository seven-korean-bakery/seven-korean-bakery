"use client";
import { useState } from "react";
import type { Locale } from "@/lib/locales";
import { replayFixture, previewReplay } from "@/lib/preview-replay";
import { createInquirySubmission } from "@/lib/inquiry-submission";
import { OrderInquiryForm } from "./order-inquiry-form";
export function ReplayInquiryForm({ locale }: { locale: Locale }) {
  const [fixture] = useState(() => replayFixture(locale));
  const [session] = useState(() =>
    createInquirySubmission(
      (payload) => previewReplay(payload, locale),
      () => fixture.requestId,
    ),
  );
  return (
    <OrderInquiryForm
      locale={locale}
      testReplay
      initialValues={fixture.values}
      submissionSession={session}
    />
  );
}
