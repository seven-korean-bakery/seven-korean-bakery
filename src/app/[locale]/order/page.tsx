import { ProductionInquiryForm } from "@/components/sections/production-inquiry-form";
import { resolveProductionLaunch } from "@/lib/production-launch";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getContent } from "@/content";
import { isLocale } from "@/lib/locales";
import { OrderInquiryPage } from "@/components/sections/order-inquiry-page";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/order">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = getContent(locale).orderInquiry;
  return {
    title: `${copy.title} | ${getContent(locale).siteTitle}`,
    description: copy.notice,
  };
}

export default async function OrderPage({
  params,
}: PageProps<"/[locale]/order">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const launch = resolveProductionLaunch({
    CF_PAGES: process.env.CF_PAGES,
    CF_PAGES_BRANCH: process.env.CF_PAGES_BRANCH,
    ORDER_SUBMISSIONS_ENABLED: process.env.ORDER_SUBMISSIONS_ENABLED,
    ORDER_APPS_SCRIPT_URL: process.env.ORDER_APPS_SCRIPT_URL,
    ORDER_APPS_SCRIPT_SHA256: process.env.ORDER_APPS_SCRIPT_SHA256,
    ORDER_PRODUCTION_ORIGIN: process.env.ORDER_PRODUCTION_ORIGIN,
  });
  return (
    <OrderInquiryPage locale={locale} launch={!!launch}>
      <ProductionInquiryForm locale={locale} config={launch} />
    </OrderInquiryPage>
  );
}
