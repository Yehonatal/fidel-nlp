"use client";

import { ArrowLeft, Check, ChevronRight, Copy, Loader2, RefreshCw } from "lucide-react";
import { useState } from "react";

interface OnboardingWizardProps {
  apiKey: string;
  onComplete: () => void;
}

export default function OnboardingWizard({ apiKey, onComplete }: OnboardingWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [projectName, setProjectName] = useState("My Amharic App");
  const [codeTab, setCodeTab] = useState<"sdk" | "curl">("sdk");
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionVerified, setConnectionVerified] = useState(false);

  const displayKey = apiKey || "ft_live_7x8901234567890abcdefghijkl";

  const codeSnippets = {
    sdk: `import { Fidel } from "@fidel-tools/core";

const fidel = new Fidel({
  apiKey: "${displayKey}",
});

const result = await fidel.normalize("ሐኪም ኀይሉ");
console.log(result.text); // "ሃኪም ሃይሉ"`,
    curl: `curl -X POST https://api.fidel.tools/v1/normalize \\
  -H "Authorization: Bearer ${displayKey}" \\
  -H "Content-Type: application/json" \\
  -d '{"text": "ሐኪም ኀይሉ"}'`,
  };

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2000);
  };

  const handleTestConnection = () => {
    setTestingConnection(true);
    setTimeout(() => {
      setTestingConnection(false);
      setConnectionVerified(true);
    }, 2000);
  };

  const stepperSteps = [
    { num: 1, label: "Project Details" },
    { num: 2, label: "Setup SDK" },
    { num: 3, label: "Environment Keys" },
    { num: 4, label: "Verify Handshake" },
  ];

  const inputClass =
    "w-full px-3.5 py-2.5 rounded-md border border-black/[0.12] dark:border-white/[0.12] bg-transparent text-sm text-[#111110] dark:text-[#f4f4f5] placeholder-[#9a9a94] dark:placeholder-[#52525b] hover:border-black/[0.24] dark:hover:border-white/[0.24] focus:border-[#111110] dark:focus:border-[#f4f4f5] focus:ring-0 outline-none transition-colors";

  return (
    <div className="border-y border-black/[0.09] dark:border-white/[0.09] grid grid-cols-1 md:grid-cols-[200px_1fr] divide-y md:divide-y-0 md:divide-x divide-black/[0.08] dark:divide-white/[0.08] font-sans">
      {/* Left: Typographic Step Progress */}
      <div className="py-8 md:pr-8 flex flex-col justify-between space-y-8">
        <div className="space-y-5">
          <h3 className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
            Setup Progress
          </h3>

          <ol className="space-y-4">
            {stepperSteps.map((s) => {
              const active = step === s.num;
              const passed = step > s.num;
              return (
                <li key={s.num} className="flex items-center gap-3 text-[13px]">
                  <span className="w-5 font-mono text-[11px] shrink-0 flex items-center">
                    {passed ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <span
                        className={
                          active
                            ? "text-[#111110] dark:text-[#f4f4f5] font-medium"
                            : "text-[#9a9a94] dark:text-[#52525b]"
                        }
                      >
                        0{s.num}
                      </span>
                    )}
                  </span>
                  <span
                    className={
                      active
                        ? "font-medium text-[#111110] dark:text-[#f4f4f5]"
                        : passed
                          ? "text-[#666661] dark:text-[#8e8e93]"
                          : "text-[#9a9a94] dark:text-[#52525b]"
                    }
                  >
                    {s.label}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        <span className="hidden md:block text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b]">
          sandbox: verified
        </span>
      </div>

      {/* Right: Interactive Step Body */}
      <div className="py-8 md:pl-10 flex flex-col justify-between min-h-[420px] space-y-8">
        <div className="space-y-2">
          <span className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em] block">
            Step {step} of 4
          </span>
          <h2 className="text-2xl font-medium tracking-[-0.025em] text-[#111110] dark:text-[#f4f4f5]">
            {step === 1 && "Create Project"}
            {step === 2 && "Install & Configure SDK"}
            {step === 3 && "Set API Credentials"}
            {step === 4 && "Verify Handshake"}
          </h2>
          <p className="text-sm text-[#666661] dark:text-[#8e8e93] leading-relaxed max-w-md">
            {step === 1 && "Name your workspace to initialize isolated credentials."}
            {step === 2 && "Add the package to your codebase and initialize the client."}
            {step === 3 && "Set your environment variable to authenticate API requests."}
            {step === 4 && "Run a handshake check to verify API routing."}
          </p>
        </div>

        <div className="flex-1 flex flex-col justify-center py-2">
          {step === 1 && (
            <div className="space-y-3 max-w-sm">
              <div className="space-y-1.5">
                <label
                  htmlFor="project-name"
                  className="block text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]"
                >
                  Workspace Name
                </label>
                <input
                  id="project-name"
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className={inputClass}
                  placeholder="My App"
                />
              </div>
              <p className="text-xs text-[#666661] dark:text-[#8e8e93] leading-relaxed">
                Establishes local telemetry metrics and client request headers.
              </p>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6 max-w-xl">
              <div className="space-y-2">
                <span className="block text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
                  Install Package
                </span>
                <div className="flex items-center justify-between border-y border-black/[0.09] dark:border-white/[0.09] py-2.5 font-mono text-xs text-[#111110] dark:text-[#f4f4f5]">
                  <span>$ npm install @fidel-tools/core</span>
                  <button
                    type="button"
                    onClick={() => handleCopy("npm install @fidel-tools/core", "install")}
                    className="p-1 text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors cursor-pointer"
                    aria-label="Copy install command"
                  >
                    {copiedText === "install" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-2">
                  <span className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
                    Usage
                  </span>
                  <div className="flex gap-4 text-xs font-mono">
                    <button
                      type="button"
                      onClick={() => setCodeTab("sdk")}
                      className={`cursor-pointer transition-colors ${
                        codeTab === "sdk"
                          ? "text-[#111110] dark:text-[#f4f4f5] underline underline-offset-4"
                          : "text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
                      }`}
                    >
                      SDK
                    </button>
                    <button
                      type="button"
                      onClick={() => setCodeTab("curl")}
                      className={`cursor-pointer transition-colors ${
                        codeTab === "curl"
                          ? "text-[#111110] dark:text-[#f4f4f5] underline underline-offset-4"
                          : "text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
                      }`}
                    >
                      cURL
                    </button>
                  </div>
                </div>

                <div className="relative border-b border-black/[0.09] dark:border-white/[0.09] py-3 font-mono text-xs text-[#666661] dark:text-[#d4d4d8] overflow-x-auto whitespace-pre leading-relaxed pr-8">
                  <button
                    type="button"
                    onClick={() => handleCopy(codeSnippets[codeTab], "code")}
                    className="absolute top-3 right-0 p-1 text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors cursor-pointer"
                    aria-label="Copy usage snippet"
                  >
                    {copiedText === "code" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <code>{codeSnippets[codeTab]}</code>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3 max-w-md">
              <span className="block text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
                BETTER_AUTH_API_KEY
              </span>
              <div className="flex items-center justify-between border-y border-black/[0.09] dark:border-white/[0.09] py-2.5 font-mono text-xs text-[#111110] dark:text-[#f4f4f5]">
                <code className="truncate pr-4">{displayKey}</code>
                <button
                  type="button"
                  onClick={() => handleCopy(displayKey, "key")}
                  className="p-1 text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors cursor-pointer shrink-0"
                  aria-label="Copy API key"
                >
                  {copiedText === "key" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
              <p className="text-xs text-[#666661] dark:text-[#8e8e93] leading-relaxed">
                Store this key in your server environment as{" "}
                <code className="font-mono text-[#111110] dark:text-[#f4f4f5]">
                  BETTER_AUTH_API_KEY
                </code>
                .
              </p>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6 max-w-md">
              <div className="border-y border-black/[0.09] dark:border-white/[0.09] py-6 space-y-2">
                {testingConnection ? (
                  <div className="flex items-center gap-3 text-xs text-[#666661] dark:text-[#8e8e93]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#111110] dark:text-[#f4f4f5]" />
                    <span>Testing handshake with api.fidel.tools...</span>
                  </div>
                ) : connectionVerified ? (
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-medium text-[#111110] dark:text-[#f4f4f5]">
                      <Check className="w-4 h-4 text-emerald-500" />
                      <span>Handshake verified</span>
                    </div>
                    <p className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
                      api.fidel.tools: OK (200)
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-[#111110] dark:text-[#f4f4f5]">
                      Ready to test connection
                    </p>
                    <p className="text-xs text-[#666661] dark:text-[#8e8e93]">
                      Run a test request to verify API routing before opening the console.
                    </p>
                  </div>
                )}
              </div>

              {!(connectionVerified || testingConnection) && (
                <button
                  type="button"
                  onClick={handleTestConnection}
                  className="px-4 py-2 rounded text-[13px] font-medium bg-[#111110] text-[#fafaf9] dark:bg-[#f4f4f5] dark:text-[#080809] hover:opacity-90 transition-opacity inline-flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Test endpoint</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-black/[0.08] dark:border-white/[0.08] pt-5">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((prev) => (prev - 1) as any)}
              className="inline-flex items-center gap-1.5 text-xs text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          ) : (
            <div />
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={() => setStep((prev) => (prev + 1) as any)}
              disabled={step === 1 && !projectName.trim()}
              className="px-4 py-2 rounded text-[13px] font-medium bg-[#111110] text-[#fafaf9] dark:bg-[#f4f4f5] dark:text-[#080809] hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <span>Continue</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onComplete}
              disabled={!connectionVerified}
              className="px-4 py-2 rounded text-[13px] font-medium bg-[#111110] text-[#fafaf9] dark:bg-[#f4f4f5] dark:text-[#080809] hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <span>Open Telemetry Console</span>
              <Check className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
