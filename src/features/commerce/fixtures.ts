import type { Commerce } from "./contracts";
import { assetPath } from "@/lib/paths";

// Illustrative branding only. No member, visit or reward is created by these fixtures.
export const demoCommerces: Record<string, Commerce> = {
  costra: {
    slug: "costra", name: "Costra", logoUrl: assetPath("/demo/costra-logo.svg"),
    heroImageUrl: assetPath("/demo/coffee.jpg"), primaryColor: "#FF9810", priority: "JOIN_CLUB",
    welcomeTitle: "Únete al Club Costra",
    description: "Suma sellos con tus visitas y descubre las ventajas del club.",
    program: { visitsRequired: 5, welcomeStamps: 1, rewardDescription: "Tu 5º café, gratis. Empiezas con 1 sello" },
    legal: { privacyUrl: "/costra/privacidad", termsUrl: "/costra/condiciones", termsVersion: "demo-v1", marketingVersion: "demo-v1" },
  },
  "fresh-food": {
    slug: "fresh-food", name: "FreshFood", logoUrl: assetPath("/demo/fresh-food-logo.svg"),
    heroImageUrl: assetPath("/demo/food.jpg"), primaryColor: "#42B908", priority: "JOIN_CLUB",
    welcomeTitle: "Únete al Club FreshFood",
    description: "Suma sellos con tus visitas y descubre las ventajas del club.",
    program: { visitsRequired: 5, welcomeStamps: 1, rewardDescription: "En tu 5ta visita, un zumo gratis." },
    legal: { privacyUrl: "/fresh-food/privacidad", termsUrl: "/fresh-food/condiciones", termsVersion: "demo-v1", marketingVersion: "demo-v1" },
  },
};
