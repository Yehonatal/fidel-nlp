import type { LanguagePack } from "@fidel-tools/core";

const packCache = new Map<string, LanguagePack>();

const PACK_REGISTRY: Record<string, () => Promise<LanguagePack>> = {
  am: () => import("@fidel-tools/lang-am").then((m) => m.default),
};

export const SUPPORTED_LANGS = Object.keys(PACK_REGISTRY);

export async function getPack(lang: string): Promise<LanguagePack> {
  const cached = packCache.get(lang);
  if (cached) {
    return cached;
  }

  const loader = PACK_REGISTRY[lang];
  if (!loader) {
    throw new Error(
      `Language "${lang}" is not supported. Available: ${SUPPORTED_LANGS.join(", ")}`,
    );
  }

  const pack = await loader();
  packCache.set(lang, pack);
  return pack;
}
