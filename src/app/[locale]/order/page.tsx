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
  // Customer interaction testing never creates a submission session.
  // Query strings and TEST endpoint fragments cannot enable sending here.
  return <OrderInquiryPage locale={locale} />;
}
