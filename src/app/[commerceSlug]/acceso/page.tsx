import { getCommerce } from "@/features/commerce/service";
import { AccessScreen } from "@/features/customer/access-screen";

export default async function AccessPage({ params }: { params: Promise<{ commerceSlug: string }> }) {
  const context = await getCommerce((await params).commerceSlug);
  return <AccessScreen {...context} />;
}
