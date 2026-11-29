import { ReplayInquiryForm } from "@/components/sections/replay-inquiry-form";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/locales";
import { OrderInquiryPage } from "@/components/sections/order-inquiry-page";
import { isPreviewReplayBuild } from "@/lib/preview-mode";

export const metadata = { robots: { index: false, follow: false } };

export default async function ReplayPage({
  params,
}: PageProps<"/[locale]/order/replay">) {
  const { locale } = await params;
  if (
    !isLocale(locale) ||
    !isPreviewReplayBuild({
      CF_PAGES: process.env.CF_PAGES,
      CF_PAGES_BRANCH: process.env.CF_PAGES_BRANCH,
    })
  )
    notFound();
  return (
    <OrderInquiryPage locale={locale} testReplay>
      <ReplayInquiryForm locale={locale} />
    </OrderInquiryPage>
  );
}
