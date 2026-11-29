"use client";
import { useState } from "react";
import type { Locale } from "@/lib/locales";
import type { ProductionLaunch } from "@/lib/production-launch";
import { createProductionSubmission } from "@/lib/production-submission";
import { OrderInquiryForm } from "./order-inquiry-form";
export function ProductionInquiryForm({
  locale,
  config,
}: {
  locale: Locale;
  config: ProductionLaunch;
}) {
  const [session] = useState(() => createProductionSubmission(config));
  return <OrderInquiryForm locale={locale} submissionSession={session} />;
}
