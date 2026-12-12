import { connection } from "next/server";
import Link from "next/link";

export default async function HomePage() {
  await connection();
  return <main className="message-screen mx-auto max-w-md min-h-dvh">
    <h1>Tu club te espera</h1>
    <p>Acerca tu móvil al NFC de tu comercio para entrar en su club.</p>
    {process.env.HABITUE_DEMO_MODE === "true" && !process.env.HABITUE_API_BASE_URL &&
      <Link href="/costra">Abrir la demostración</Link>}
  </main>;
}
