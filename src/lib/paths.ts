export function assetPath(path: string) {
  return `${process.env.NEXT_PUBLIC_HABITUE_BASE_PATH ?? ""}${path}`;
}
