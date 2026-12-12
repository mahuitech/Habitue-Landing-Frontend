import { notFound } from "next/navigation";
import { getCommerce } from "@/features/commerce/service";
import { MemberScreen } from "@/features/customer/member-screen";

export default async function MemberPage({ params }: { params: Promise<{ commerceSlug: string }> }) {
  const { commerce, isPreview } = await getCommerce((await params).commerceSlug);
  if (isPreview) notFound();
  return <MemberScreen key={commerce.slug} commerce={commerce} />;
}
