import Image from "next/image";
import { assetPath } from "@/lib/paths";

export function PoweredBy() {
  return <footer className="powered-by"><span>Con tecnología de</span><span className="habitue-wordmark"><Image src={assetPath("/brand/habitue.png")} alt="habitué" width={2000} height={2000} /></span></footer>;
}
