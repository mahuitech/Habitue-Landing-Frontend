import { notFound } from "next/navigation";
import { WelcomePreview } from "@/features/commerce/preview/welcome-preview";
import { getPanelOrigin } from "@/features/commerce/preview/panel-origin";

export default function WelcomePreviewPage() {
  const panelOrigin = getPanelOrigin(process.env.HABITUE_PANEL_ORIGIN);
  if (!panelOrigin) notFound();

  return <WelcomePreview panelOrigin={panelOrigin} />;
}
