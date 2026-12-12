import { MerchantHero } from "./merchant-hero";
import { StampPreview } from "@/features/loyalty/components/stamp-preview";
import { LandingActions } from "./landing-actions";
import type { CommerceContext } from "../contracts";
import type { PreviewScenario } from "../preview/protocol";

export function LandingScreen({ commerce, isPreview, previewScenario }: CommerceContext & { previewScenario?: PreviewScenario }) {
  return <main className="landing-screen">
    <MerchantHero commerce={commerce} />
    <div className="landing-body">
      <h1>{commerce.welcomeTitle}</h1>
      <p className="welcome-description">{commerce.description}</p>
      <LandingActions slug={commerce.slug} name={commerce.name} priority={commerce.priority}
        isPreview={isPreview} previewScenario={previewScenario}>
        {commerce.program && <StampPreview program={commerce.program} />}
      </LandingActions>
    </div>
  </main>;
}
