import { getRequiredSession } from "@/lib/session";
import { listApiKeys } from "@/lib/api-keys";
import ApiKeysClient from "./api-keys-client";

export default async function ApiKeysPage() {
  const session = await getRequiredSession();

  let rawKeys: Awaited<ReturnType<typeof listApiKeys>> = [];
  try {
    rawKeys = await listApiKeys(session.user.id);
  } catch (err) {
    console.error("Failed to list API keys:", err);
  }

  const keys = rawKeys.map((k) => ({
    id: k.id,
    name: k.name,
    keyPrefix: k.keyPrefix,
    status: k.status,
    lastUsedAt: k.lastUsedAt ? new Date(k.lastUsedAt) : null,
    expiresAt: k.expiresAt ? new Date(k.expiresAt) : null,
    createdAt: new Date(k.createdAt),
  }));

  return (
    <div className="max-w-5xl mx-auto py-10 px-6 sm:px-10 animate-fade-in font-sans">
      <div className="text-[11px] text-[#9a9a94] dark:text-[#52525b] font-mono uppercase tracking-[0.08em] mb-3">
        Console / API Keys
      </div>

      <div className="border-b border-black/[0.09] dark:border-white/[0.09] pb-6 mb-8">
        <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.025em] text-[#111110] dark:text-[#f4f4f5]">
          API Credentials
        </h1>
        <p className="text-sm text-[#666661] dark:text-[#8e8e93] mt-1">
          Use these credentials to authenticate calls to the Amharic NLP API endpoints.
        </p>
      </div>

      <ApiKeysClient initialKeys={keys} />
    </div>
  );
}
