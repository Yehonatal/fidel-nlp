"use client";

import { ArrowRight, Check, Copy, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface ApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  status: "active" | "revoked";
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
}

interface NewKey {
  raw: string;
  prefix: string;
  name: string;
}

type LangSnippet = "curl" | "javascript" | "python";
type EndpointOption = "normalize" | "stem" | "tokenize" | "stopwords";

export default function ApiKeysClient({ initialKeys }: { initialKeys: ApiKey[] }) {
  const router = useRouter();
  const [keys, setKeys] = useState<ApiKey[]>(initialKeys);
  const [showCreate, setShowCreate] = useState(false);
  const [newKey, setNewKey] = useState<NewKey | null>(null);
  const [creating, setCreating] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [keyName, setKeyName] = useState("");
  const [expiryDays, setExpiryDays] = useState<string>("never");

  const [activeLang, setActiveLang] = useState<LangSnippet>("curl");
  const [activeEndpoint, setActiveEndpoint] = useState<EndpointOption>("normalize");

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);

    let expiresAt: string | undefined;
    if (expiryDays !== "never") {
      const date = new Date();
      date.setDate(date.getDate() + parseInt(expiryDays));
      expiresAt = date.toISOString();
    }

    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: keyName, expiresAt }),
      });

      if (!res.ok) throw new Error("Failed to create key");

      const data = await res.json();
      setNewKey(data.key);

      const createdKey: ApiKey = {
        id: data.key.id,
        name: data.key.name,
        keyPrefix: data.key.prefix,
        status: "active",
        lastUsedAt: null,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        createdAt: new Date(),
      };
      setKeys((prev) => [createdKey, ...prev]);

      setShowCreate(false);
      setKeyName("");
      setExpiryDays("never");
      router.refresh();
    } catch (err) {
      console.error(err);
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(id: string) {
    if (!confirm("Are you sure you want to revoke this key? This cannot be undone.")) return;

    setRevoking(id);
    try {
      const res = await fetch(`/api/keys/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Failed to revoke key (${res.status})`);
      }
      setKeys((prev) => prev.map((k) => (k.id === id ? { ...k, status: "revoked" as const } : k)));
      router.refresh();
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : "Failed to revoke API key.");
    } finally {
      setRevoking(null);
    }
  }

  function copyToClipboard(text: string, code = false) {
    navigator.clipboard.writeText(text);
    if (code) {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } else {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  const apiKeyValue = newKey ? newKey.raw : "ft_your_api_key_here";
  const currentOrigin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const apiBaseUrl = `${currentOrigin}/api/v1`;

  const payloads: Record<EndpointOption, { path: string; data: object }> = {
    normalize: {
      path: "/normalize",
      data: { text: "ሃይማኖት", lang: "am" },
    },
    stem: {
      path: "/stem",
      data: { word: "ልጆቻቸውን", lang: "am" },
    },
    tokenize: {
      path: "/tokenize",
      data: { text: "ፊደል ቱልስ። በጣም ጥሩ ነው።", lang: "am" },
    },
    stopwords: {
      path: "/stopwords",
      data: {
        text: "ይህ ልጅ በጣም ጎበዝ ነው",
        lang: "am",
      },
    },
  };

  const getCodeSnippet = () => {
    const { path, data } = payloads[activeEndpoint];
    const fullUrl = `${apiBaseUrl}${path}`;

    if (activeLang === "curl") {
      return `curl -X POST "${fullUrl}" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: ${apiKeyValue}" \\
  -d '${JSON.stringify(data, null, 2)}'`;
    }

    if (activeLang === "javascript") {
      return `fetch("${fullUrl}", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-api-key": "${apiKeyValue}"
  },
  body: JSON.stringify(${JSON.stringify(data, null, 4)})
})
  .then(res => res.json())
  .then(data => console.log(data))
  .catch(err => console.error(err));`;
    }

    if (activeLang === "python") {
      return `import requests

url = "${fullUrl}"
headers = {
    "Content-Type": "application/json",
    "x-api-key": "${apiKeyValue}"
}
data = ${JSON.stringify(data, null, 4).replace(/true/g, "True").replace(/false/g, "False").replace(/null/g, "None")}

response = requests.post(url, headers=headers, json=data)
print(response.json())`;
    }

    return "";
  };

  const fieldClass =
    "w-full px-3.5 py-2.5 rounded-md border border-black/[0.12] dark:border-white/[0.12] bg-transparent text-sm text-[#111110] dark:text-[#f4f4f5] placeholder-[#9a9a94] dark:placeholder-[#52525b] hover:border-black/[0.24] dark:hover:border-white/[0.24] focus:border-[#111110] dark:focus:border-[#f4f4f5] focus:ring-0 outline-none transition-colors";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 items-start font-sans">
      <div className="lg:col-span-2 space-y-10">
        {/* New Key Reveal */}
        {newKey && (
          <div className="border-l-2 border-amber-500 pl-5 py-1 space-y-3 animate-fade-in">
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-[#111110] dark:text-[#f4f4f5]">
                New API key generated
              </h3>
              <p className="text-xs text-[#666661] dark:text-[#8e8e93]">
                Copy this key now. For security reasons, it will not be shown again.
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 border-y border-black/[0.09] dark:border-white/[0.09] py-2.5 font-mono text-xs">
              <code className="break-all text-[#111110] dark:text-[#f4f4f5] select-all">
                {newKey.raw}
              </code>
              <button
                type="button"
                onClick={() => copyToClipboard(newKey.raw)}
                className="shrink-0 inline-flex items-center gap-1.5 text-xs text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setNewKey(null)}
              className="text-xs text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] underline underline-offset-4 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Create Form / Action Header */}
        {showCreate ? (
          <div className="border-y border-black/[0.09] dark:border-white/[0.09] py-6 animate-fade-in space-y-5">
            <div>
              <h3 className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
                Generate API Credential
              </h3>
              <p className="text-xs text-[#666661] dark:text-[#8e8e93] mt-1">
                Each key grants access to the Amharic preprocessing pipeline.
              </p>
            </div>

            <form onSubmit={handleCreate} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-1">
                  <label className="text-[11px] uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] font-mono">
                    Key Name
                  </label>
                  <input
                    type="text"
                    value={keyName}
                    onChange={(e) => setKeyName(e.target.value)}
                    placeholder='e.g. "Production Server"'
                    required
                    maxLength={80}
                    className={fieldClass}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] font-mono">
                    Expiration
                  </label>
                  <select
                    value={expiryDays}
                    onChange={(e) => setExpiryDays(e.target.value)}
                    className={`${fieldClass} bg-[#fafaf9] dark:bg-[#080809]`}
                  >
                    <option value="never">Never (Permanent)</option>
                    <option value="7">7 Days</option>
                    <option value="30">30 Days</option>
                    <option value="90">90 Days</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-4 pt-1">
                <button
                  type="submit"
                  disabled={creating || !keyName.trim()}
                  className="px-4 py-2 rounded text-[13px] font-medium bg-[#111110] text-[#fafaf9] dark:bg-[#f4f4f5] dark:text-[#080809] hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
                >
                  {creating ? "Generating..." : "Generate key"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreate(false);
                    setKeyName("");
                    setExpiryDays("never");
                  }}
                  className="text-xs text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <h2 className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
              Active Credentials ({keys.filter((k) => k.status === "active").length})
            </h2>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded text-[13px] font-medium bg-[#111110] text-[#fafaf9] dark:bg-[#f4f4f5] dark:text-[#080809] hover:opacity-90 transition-opacity cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Generate key</span>
            </button>
          </div>
        )}

        {/* Keys Table */}
        {keys.length > 0 ? (
          <div className="border-y border-black/[0.09] dark:border-white/[0.09] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-black/[0.09] dark:border-white/[0.09]">
                  <th className="py-3 pr-4 font-mono font-medium text-[#9a9a94] dark:text-[#52525b] uppercase">
                    Name
                  </th>
                  <th className="py-3 px-3 font-mono font-medium text-[#9a9a94] dark:text-[#52525b] uppercase">
                    Prefix
                  </th>
                  <th className="py-3 px-3 font-mono font-medium text-[#9a9a94] dark:text-[#52525b] uppercase">
                    Status
                  </th>
                  <th className="py-3 px-3 font-mono font-medium text-[#9a9a94] dark:text-[#52525b] uppercase">
                    Expires
                  </th>
                  <th className="py-3 px-3 font-mono font-medium text-[#9a9a94] dark:text-[#52525b] uppercase">
                    Last Used
                  </th>
                  <th className="py-3 pl-3 text-right font-mono font-medium text-[#9a9a94] dark:text-[#52525b] uppercase">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.08] dark:divide-white/[0.08]">
                {keys.map((key) => {
                  const isRevoked = key.status === "revoked";
                  const isExpired = key.expiresAt ? new Date(key.expiresAt) < new Date() : false;

                  return (
                    <tr key={key.id}>
                      <td className="py-3.5 pr-4">
                        <p
                          className={`font-medium truncate max-w-[150px] ${
                            isRevoked
                              ? "text-[#9a9a94] dark:text-[#52525b] line-through"
                              : "text-[#111110] dark:text-[#f4f4f5]"
                          }`}
                        >
                          {key.name}
                        </p>
                        <p className="text-[11px] text-[#9a9a94] dark:text-[#52525b] font-mono">
                          {new Date(key.createdAt).toLocaleDateString()}
                        </p>
                      </td>
                      <td className="py-3.5 px-3 font-mono text-[#666661] dark:text-[#8e8e93]">
                        {key.keyPrefix}&bull;&bull;&bull;&bull;
                      </td>
                      <td className="py-3.5 px-3 font-mono">
                        <span
                          className={
                            isRevoked
                              ? "text-red-500"
                              : isExpired
                                ? "text-amber-500"
                                : "text-emerald-600 dark:text-emerald-400"
                          }
                        >
                          {isRevoked ? "revoked" : isExpired ? "expired" : "active"}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-mono text-[#666661] dark:text-[#8e8e93]">
                        {key.expiresAt ? new Date(key.expiresAt).toLocaleDateString() : "Never"}
                      </td>
                      <td className="py-3.5 px-3 font-mono text-[#666661] dark:text-[#8e8e93]">
                        {key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleDateString() : "Never"}
                      </td>
                      <td className="py-3.5 pl-3 text-right">
                        {key.status === "active" && !isExpired && (
                          <button
                            type="button"
                            onClick={() => handleRevoke(key.id)}
                            disabled={revoking === key.id}
                            className="text-xs text-[#666661] dark:text-[#8e8e93] hover:text-red-500 disabled:opacity-50 transition-colors cursor-pointer inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>{revoking === key.id ? "Revoking..." : "Revoke"}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="border-y border-black/[0.09] dark:border-white/[0.09] py-10 text-xs text-[#666661] dark:text-[#8e8e93]">
            No API credentials yet. Generate a key to start calling the Amharic NLP routes.
          </p>
        )}

        {/* SDK Quick Start */}
        <div className="border-y border-black/[0.09] dark:border-white/[0.09] py-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
              SDK Quick Start
            </h3>

            <select
              value={activeEndpoint}
              onChange={(e) => setActiveEndpoint(e.target.value as EndpointOption)}
              className="text-xs font-mono bg-[#fafaf9] dark:bg-[#080809] border-b border-black/[0.14] dark:border-white/[0.14] py-1 text-[#111110] dark:text-[#f4f4f5] outline-none"
            >
              <option value="normalize">POST /normalize</option>
              <option value="stem">POST /stem</option>
              <option value="tokenize">POST /tokenize</option>
              <option value="stopwords">POST /stopwords</option>
            </select>
          </div>

          <div className="flex border-b border-black/[0.08] dark:border-white/[0.08] gap-5 text-xs font-mono">
            {(["curl", "javascript", "python"] as LangSnippet[]).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setActiveLang(lang)}
                className={`pb-2 border-b-2 -mb-px cursor-pointer transition-colors ${
                  activeLang === lang
                    ? "border-[#111110] dark:border-[#f4f4f5] text-[#111110] dark:text-[#f4f4f5]"
                    : "border-transparent text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
                }`}
              >
                {lang === "javascript" ? "JavaScript" : lang === "python" ? "Python" : "cURL"}
              </button>
            ))}
          </div>

          <div className="relative">
            <pre className="py-2 text-xs font-mono text-[#111110] dark:text-[#d4d4d8] overflow-x-auto leading-relaxed max-h-[300px] pr-8">
              <code>{getCodeSnippet()}</code>
            </pre>
            <button
              type="button"
              onClick={() => copyToClipboard(getCodeSnippet(), true)}
              className="absolute top-2 right-0 p-1 text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors cursor-pointer"
              title="Copy code snippet"
              aria-label="Copy code snippet"
            >
              {copiedCode ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Right Column */}
      <div className="space-y-10">
        <div className="border-t border-black/[0.09] dark:border-white/[0.09] pt-5 space-y-3">
          <h3 className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
            Security
          </h3>
          <ul className="space-y-2.5 text-xs text-[#666661] dark:text-[#8e8e93] leading-relaxed">
            <li className="flex items-baseline gap-2">
              <span className="text-[#9a9a94] dark:text-[#52525b] shrink-0">&mdash;</span>
              <span>Never expose keys in client-side code.</span>
            </li>
            <li className="flex items-baseline gap-2">
              <span className="text-[#9a9a94] dark:text-[#52525b] shrink-0">&mdash;</span>
              <span>Use short-lived keys for scripts and CI jobs.</span>
            </li>
            <li className="flex items-baseline gap-2">
              <span className="text-[#9a9a94] dark:text-[#52525b] shrink-0">&mdash;</span>
              <span>Separate credentials per environment.</span>
            </li>
          </ul>
        </div>

        <div className="border-t border-black/[0.09] dark:border-white/[0.09] pt-5 space-y-4">
          <h3 className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
            Authorized Scopes
          </h3>
          <div className="space-y-2 text-xs text-[#666661] dark:text-[#8e8e93]">
            {[
              "Ge'ez Character Normalization",
              "Sentence & Word Tokenizer",
              "Amharic Stopword Removal",
              "Affix Morphological Stemmer",
              "SERA / Felig Transliteration",
            ].map((scope, idx) => (
              <div key={idx} className="flex items-baseline gap-2">
                <span className="text-[#9a9a94] dark:text-[#52525b]">&mdash;</span>
                <span>{scope}</span>
              </div>
            ))}
          </div>

          <div className="pt-2">
            <Link
              href="/docs"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#111110] dark:text-[#f4f4f5] underline underline-offset-4 hover:opacity-75 transition-opacity"
            >
              <span>API Reference</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
