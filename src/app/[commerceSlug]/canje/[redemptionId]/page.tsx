import { notFound } from "next/navigation";
import { getCommerce } from "@/features/commerce/service";
import { RedemptionScreen } from "@/features/customer/redemption-screen";

export default async function RedemptionPage({ params }: {
  params: Promise<{ commerceSlug: string; redemptionId: string }>;
}) {
  const { commerceSlug, redemptionId } = await params;
  const { commerce, isPreview } = await getCommerce(commerceSlug);
  if (isPreview || !redemptionId || redemptionId.length > 256) notFound();
  return <RedemptionScreen key={`${commerce.slug}/${redemptionId}`} slug={commerce.slug} redemptionId={redemptionId} />;
}
