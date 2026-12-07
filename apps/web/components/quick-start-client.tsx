"use client";

import { useState } from "react";
import { Copy, Check } from "lucide-react";

interface QuickStartClientProps {
  apiKey: string;
}

export default function QuickStartClient({ apiKey }: QuickStartClientProps) {
  const [activeTab, setActiveTab] = useState<"curl" | "js" | "python">("curl");
  const [copied, setCopied] = useState(false);

  const displayKey = apiKey || "ft_live_your_api_key_goes_here";

  const codeSnippets = {
    curl: `curl -X POST https://api.fidel.tools/v1/normalize \\
  -H "Authorization: Bearer ${displayKey}" \\
  -H "Content-Type: application/json" \\
  -d '{"text": "ሐኪም ኀይሉ"}'`,
    js: `import { Fidel } from "@fidel-tools/core";

const fidel = new Fidel({ apiKey: "${displayKey}" });

const result = await fidel.normalize("ሐኪም ኀይሉ");
console.log(result.text); // "ሃኪም ሃይሉ"`,
    python: `import requests

url = "https://api.fidel.tools/v1/normalize"
headers = {
    "Authorization": "Bearer ${displayKey}",
    "Content-Type": "application/json"
}
data = {
    "text": "ሐኪም ኀይሉ"
}

response = requests.post(url, headers=headers, json=data)
print(response.json())`,
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(codeSnippets[activeTab]);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="border-y border-black/[0.09] dark:border-white/[0.09] font-mono text-xs flex flex-col">
      <div className="border-b border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
        <div className="flex gap-5">
          {(["curl", "js", "python"] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setActiveTab(lang)}
              className={`py-2.5 border-b-2 -mb-px cursor-pointer transition-colors ${
                activeTab === lang
                  ? "border-[#111110] dark:border-[#f4f4f5] text-[#111110] dark:text-[#f4f4f5]"
                  : "border-transparent text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
              }`}
            >
              {lang === "js" ? "JavaScript" : lang === "python" ? "Python" : "cURL"}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={copyToClipboard}
          className="p-1.5 text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors cursor-pointer"
          title="Copy Code"
          aria-label="Copy snippet"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-emerald-500" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      <div className="py-5 overflow-x-auto whitespace-pre text-[#111110] dark:text-[#d4d4d8] leading-relaxed min-h-[190px]">
        <code>{codeSnippets[activeTab]}</code>
      </div>

      <div className="border-t border-black/[0.08] dark:border-white/[0.08] py-2.5 flex items-center justify-between text-[11px] text-[#9a9a94] dark:text-[#52525b]">
        <span>status: ready</span>
        <span>api.fidel.tools</span>
      </div>
    </div>
  );
}
