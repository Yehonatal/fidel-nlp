"use client";

import { AlertCircle, Check, Copy, Loader2, Search, Send } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import apiDocs from "@/lib/api-docs.json";

type LanguageTab = "curl" | "javascript" | "python";
type TabType = "documentation" | "try-it";

interface RequestParam {
  type: string;
  required: boolean;
  description: string;
  example: any;
}

interface Endpoint {
  id: string;
  name: string;
  method: string;
  path: string;
  category: string;
  description: string;
  auth: boolean;
  requestBody: Record<string, RequestParam>;
  responses: Record<string, { description: string; example: any }>;
}

export default function DocsPage() {
  const [selectedEndpointId, setSelectedEndpointId] = useState<string>("overview");
  const [activeTab, setActiveTab] = useState<TabType>("documentation");
  const [activeLang, setActiveLang] = useState<LanguageTab>("curl");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [copiedText, setCopiedText] = useState(false);
  const [apiKey, setApiKey] = useState<string>("");

  const [requestJson, setRequestJson] = useState<string>("");
  const [isValidJson, setIsValidJson] = useState(true);
  const [responseStatus, setResponseStatus] = useState<number | null>(null);
  const [responseBody, setResponseBody] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [executionTime, setExecutionTime] = useState<number | null>(null);

  const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL || "https://api.fidel.tools";
  const endpoints = apiDocs.endpoints as unknown as Endpoint[];

  const selectedEndpoint = useMemo(() => {
    if (selectedEndpointId === "overview") return null;
    return endpoints.find((e) => e.id === selectedEndpointId) || endpoints[0];
  }, [endpoints, selectedEndpointId]) as Endpoint | null;

  useEffect(() => {
    if (selectedEndpoint) {
      const defaultBody: Record<string, any> = {};
      Object.entries(selectedEndpoint.requestBody).forEach(([key, param]) => {
        defaultBody[key] = param.example;
      });
      setRequestJson(JSON.stringify(defaultBody, null, 2));
      setIsValidJson(true);
      setResponseBody(null);
      setResponseStatus(null);
      setExecutionTime(null);
    }
  }, [selectedEndpoint]);

  const handleJsonChange = (val: string) => {
    setRequestJson(val);
    try {
      JSON.parse(val);
      setIsValidJson(true);
    } catch {
      setIsValidJson(false);
    }
  };

  const filteredEndpoints = useMemo(() => {
    return endpoints.filter((e) => {
      const q = searchQuery.toLowerCase();
      return (
        e.name.toLowerCase().includes(q) ||
        e.path.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q)
      );
    });
  }, [endpoints, searchQuery]);

  const categories = useMemo(() => {
    const cats: Record<string, Endpoint[]> = {};
    filteredEndpoints.forEach((e) => {
      if (!cats[e.category]) {
        cats[e.category] = [];
      }
      cats[e.category].push(e);
    });
    return cats;
  }, [filteredEndpoints]);

  const codeSnippets = useMemo(() => {
    if (!selectedEndpoint) return { curl: "", javascript: "", python: "" };

    const parsedBody = isValidJson ? requestJson : "{}";
    const fullUrl = `${apiBaseUrl}${selectedEndpoint.path}`;
    const cleanJsonString = parsedBody.replace(/\n/g, "\n  ");

    const curl = `curl -X ${selectedEndpoint.method} ${fullUrl} \\
  -H "Content-Type: application/json" \\
  ${selectedEndpoint.auth ? `-H "x-api-key: ${apiKey || "YOUR_API_KEY"}" \\` : ""}
  ${selectedEndpoint.method !== "GET" ? `-d '${parsedBody}'` : ""}`;

    const javascript = `const response = await fetch("${fullUrl}", {
  method: "${selectedEndpoint.method}",
  headers: {
    "Content-Type": "application/json",
    ${selectedEndpoint.auth ? `"x-api-key": "${apiKey || "YOUR_API_KEY"}"` : ""}
  }${
    selectedEndpoint.method !== "GET"
      ? `,
  body: JSON.stringify(${cleanJsonString})`
      : ""
  }
});

const data = await response.json();
console.log(data);`;

    const python = `import requests

url = "${fullUrl}"
headers = {
    "Content-Type": "application/json",
    ${selectedEndpoint.auth ? `"x-api-key": "${apiKey || "YOUR_API_KEY"}"` : ""}
}
${
  selectedEndpoint.method !== "GET"
    ? `payload = ${parsedBody}

response = requests.${selectedEndpoint.method.toLowerCase()}(url, json=payload, headers=headers)`
    : `response = requests.${selectedEndpoint.method.toLowerCase()}(url, headers=headers)`
}

print(response.json())`;

    return { curl, javascript, python };
  }, [selectedEndpoint, apiKey, requestJson, isValidJson, apiBaseUrl]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  const runTestRequest = async () => {
    if (!isValidJson || isLoading || !selectedEndpoint) return;
    setIsLoading(true);
    setResponseBody(null);
    setResponseStatus(null);
    setExecutionTime(null);

    const startTime = performance.now();
    const fullUrl = `${apiBaseUrl}${selectedEndpoint.path}`;

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (selectedEndpoint.auth && apiKey) {
        headers["x-api-key"] = apiKey;
      }

      const options: RequestInit = {
        method: selectedEndpoint.method,
        headers,
      };

      if (selectedEndpoint.method !== "GET") {
        options.body = requestJson;
      }

      const res = await fetch(fullUrl, options);
      const endTime = performance.now();
      setExecutionTime(Math.round(endTime - startTime));
      setResponseStatus(res.status);

      const json = await res.json().catch(() => null);
      setResponseBody(json || { message: `Request completed with status ${res.status}` });
    } catch (err: any) {
      const endTime = performance.now();
      setExecutionTime(Math.round(endTime - startTime));
      setResponseStatus(500);
      setResponseBody({
        error: "Connection Failed",
        message: err.message || "Failed to make request. Ensure the API server is active.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex-grow w-full max-w-6xl mx-auto px-6 sm:px-10 py-12 md:py-16 grid grid-cols-1 lg:grid-cols-4 gap-10 lg:gap-12">
      {/* Left Sidebar Navigation */}
      <aside className="lg:col-span-1 space-y-8">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-[#9a9a94] dark:text-[#52525b] pointer-events-none" />
          <input
            type="text"
            placeholder="Filter endpoints..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-2 rounded-md border border-black/[0.12] dark:border-white/[0.12] hover:border-black/[0.24] dark:hover:border-white/[0.24] focus:border-[#111110] dark:focus:border-[#f4f4f5] bg-transparent text-xs text-[#111110] dark:text-[#f4f4f5] placeholder-[#9a9a94] dark:placeholder-[#52525b] outline-none transition-colors"
          />
        </div>

        <div className="space-y-6 max-h-[calc(100vh-160px)] overflow-y-auto">
          <div className="space-y-2">
            <h3 className="text-[10px] font-mono tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] uppercase">
              Reference
            </h3>
            <button
              type="button"
              onClick={() => {
                setSelectedEndpointId("overview");
                setActiveTab("documentation");
              }}
              className={`w-full text-left py-1.5 text-[13px] transition-colors cursor-pointer ${
                selectedEndpointId === "overview"
                  ? "text-[#111110] dark:text-[#f4f4f5] font-medium"
                  : "text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
              }`}
            >
              {selectedEndpointId === "overview" ? "— Overview" : "Overview"}
            </button>
          </div>

          {Object.entries(categories).length === 0 ? (
            <p className="text-xs text-[#9a9a94] dark:text-[#52525b] py-4">No matching endpoints</p>
          ) : (
            Object.entries(categories).map(([cat, list]) => (
              <div key={cat} className="space-y-2">
                <h3 className="text-[10px] font-mono tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] uppercase">
                  {cat}
                </h3>
                <div className="space-y-1">
                  {list.map((e) => {
                    const active = e.id === selectedEndpointId;
                    return (
                      <button
                        key={e.id}
                        type="button"
                        onClick={() => setSelectedEndpointId(e.id)}
                        className={`w-full flex items-baseline justify-between gap-2 py-1.5 text-left text-[13px] transition-colors cursor-pointer ${
                          active
                            ? "text-[#111110] dark:text-[#f4f4f5] font-medium"
                            : "text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
                        }`}
                      >
                        <span className="truncate">{active ? `— ${e.name}` : e.name}</span>
                        <span className="text-[10px] font-mono text-[#9a9a94] dark:text-[#52525b] shrink-0">
                          {e.method}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main Details & Code */}
      <main className="lg:col-span-3 grid grid-cols-1 xl:grid-cols-5 gap-10">
        {selectedEndpointId === "overview" || !selectedEndpoint ? (
          <section className="xl:col-span-5 space-y-12 animate-fade-in">
            <div className="space-y-3 pb-8 border-b border-black/[0.09] dark:border-white/[0.09]">
              <span className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] block">
                API Reference
              </span>
              <h1 className="text-3xl font-medium text-[#111110] dark:text-[#f4f4f5] tracking-[-0.03em]">
                Fidel NLP API Reference
              </h1>
              <p className="text-sm text-[#666661] dark:text-[#8e8e93] leading-relaxed max-w-2xl">
                Interactive REST documentation for Amharic and Ethiopic text preprocessing
                endpoints, built by Fidel Tools.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
              {/* Base Endpoints */}
              <div className="border-t border-black/[0.09] dark:border-white/[0.09] pt-6 space-y-4">
                <h2 className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
                  Base Endpoints
                </h2>
                <p className="text-[13px] text-[#666661] dark:text-[#8e8e93] leading-relaxed">
                  Target the local development server while managed cloud clusters are being
                  provisioned.
                </p>
                <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08] border-y border-black/[0.08] dark:border-white/[0.08]">
                  <div className="relative group py-3">
                    <span className="text-[10px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase block">
                      Production
                    </span>
                    <div className="mt-1 font-mono text-xs text-[#111110] dark:text-[#f4f4f5] select-none blur-sm group-hover:blur-[1px] transition-all">
                      https://api.fidel.tools
                    </div>
                    <div className="absolute inset-0 bg-[#fafaf9]/90 dark:bg-[#080809]/90 flex items-center opacity-0 group-hover:opacity-100 transition-opacity cursor-not-allowed">
                      <span className="text-[11px] font-mono text-amber-600 dark:text-amber-400">
                        Provisioning — infrastructure under construction
                      </span>
                    </div>
                  </div>

                  <div className="py-3">
                    <span className="text-[10px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase block">
                      Local Development
                    </span>
                    <pre className="mt-1 text-xs font-mono text-[#111110] dark:text-[#f4f4f5] overflow-x-auto select-all">
                      http://localhost:3001
                    </pre>
                  </div>
                </div>
              </div>

              {/* Authentication */}
              <div className="border-t border-black/[0.09] dark:border-white/[0.09] pt-6 space-y-4">
                <h2 className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
                  Authentication
                </h2>
                <p className="text-[13px] text-[#666661] dark:text-[#8e8e93] leading-relaxed">
                  Pass your API key on protected endpoints using either of these request headers:
                </p>
                <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08] border-y border-black/[0.08] dark:border-white/[0.08]">
                  <div className="py-3">
                    <span className="text-[10px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase block">
                      Custom Header (Preferred)
                    </span>
                    <pre className="mt-1 text-xs font-mono text-[#111110] dark:text-[#f4f4f5] overflow-x-auto select-all">
                      x-api-key: ft_your_api_key_here
                    </pre>
                  </div>
                  <div className="py-3">
                    <span className="text-[10px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase block">
                      Authorization Header
                    </span>
                    <pre className="mt-1 text-xs font-mono text-[#111110] dark:text-[#f4f4f5] overflow-x-auto select-all">
                      Authorization: Bearer ft_your_api_key_here
                    </pre>
                  </div>
                </div>
              </div>
            </div>

            {/* HTTP Status Codes */}
            <div className="space-y-4">
              <h2 className="text-[11px] font-mono tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] uppercase">
                HTTP Status Codes
              </h2>
              <div className="border-y border-black/[0.09] dark:border-white/[0.09] overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-black/[0.09] dark:border-white/[0.09]">
                      <th className="py-3 pr-6 font-mono font-medium uppercase text-[#9a9a94] dark:text-[#52525b] w-20">
                        Code
                      </th>
                      <th className="py-3 pr-6 font-mono font-medium uppercase text-[#9a9a94] dark:text-[#52525b] w-44">
                        Status
                      </th>
                      <th className="py-3 font-mono font-medium uppercase text-[#9a9a94] dark:text-[#52525b]">
                        Description
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.08] dark:divide-white/[0.08]">
                    <tr>
                      <td className="py-3 pr-6 font-mono text-emerald-600 dark:text-emerald-400">
                        200
                      </td>
                      <td className="py-3 pr-6 font-mono text-[#111110] dark:text-[#f4f4f5]">OK</td>
                      <td className="py-3 text-[#666661] dark:text-[#8e8e93]">
                        Request completed successfully and returned requested payload data.
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-6 font-mono text-red-500">400</td>
                      <td className="py-3 pr-6 font-mono text-[#111110] dark:text-[#f4f4f5]">
                        Bad Request
                      </td>
                      <td className="py-3 text-[#666661] dark:text-[#8e8e93]">
                        Validation failed or request JSON body does not match endpoint schemas.
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-6 font-mono text-red-500">401</td>
                      <td className="py-3 pr-6 font-mono text-[#111110] dark:text-[#f4f4f5]">
                        Unauthorized
                      </td>
                      <td className="py-3 text-[#666661] dark:text-[#8e8e93]">
                        Missing, invalid, or inactive API key passed in headers.
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-6 font-mono text-red-500">429</td>
                      <td className="py-3 pr-6 font-mono text-[#111110] dark:text-[#f4f4f5]">
                        Too Many Requests
                      </td>
                      <td className="py-3 text-[#666661] dark:text-[#8e8e93]">
                        Rate limit exceeded for developer key or IP address.
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-6 font-mono text-red-500">500</td>
                      <td className="py-3 pr-6 font-mono text-[#111110] dark:text-[#f4f4f5]">
                        Internal Server Error
                      </td>
                      <td className="py-3 text-[#666661] dark:text-[#8e8e93]">
                        An unhandled exception or database connection error occurred on the API
                        server.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        ) : (
          <>
            <section className="xl:col-span-3 space-y-8">
              <div className="space-y-3 pb-6 border-b border-black/[0.09] dark:border-white/[0.09]">
                <div className="flex items-center gap-3 font-mono text-xs">
                  <span className="text-[#111110] dark:text-[#f4f4f5] font-medium">
                    {selectedEndpoint.method}
                  </span>
                  <span className="text-[#666661] dark:text-[#8e8e93]">
                    {selectedEndpoint.path}
                  </span>
                </div>

                <h1 className="text-2xl font-medium text-[#111110] dark:text-[#f4f4f5] tracking-[-0.02em]">
                  {selectedEndpoint.name}
                </h1>

                <p className="text-[13px] text-[#666661] dark:text-[#8e8e93] leading-relaxed">
                  {selectedEndpoint.description}
                </p>
              </div>

              {/* Tabs */}
              <div className="flex gap-6 border-b border-black/[0.09] dark:border-white/[0.09] text-[13px]">
                <button
                  type="button"
                  onClick={() => setActiveTab("documentation")}
                  className={`pb-2.5 border-b-2 -mb-px transition-colors cursor-pointer ${
                    activeTab === "documentation"
                      ? "border-[#111110] dark:border-[#f4f4f5] text-[#111110] dark:text-[#f4f4f5] font-medium"
                      : "border-transparent text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
                  }`}
                >
                  Documentation
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("try-it")}
                  className={`pb-2.5 border-b-2 -mb-px transition-colors cursor-pointer ${
                    activeTab === "try-it"
                      ? "border-[#111110] dark:border-[#f4f4f5] text-[#111110] dark:text-[#f4f4f5] font-medium"
                      : "border-transparent text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
                  }`}
                >
                  Try it out
                </button>
              </div>

              {activeTab === "documentation" ? (
                <div className="space-y-8">
                  {selectedEndpoint.auth && (
                    <div className="border-l-2 border-black/[0.2] dark:border-white/[0.2] pl-4 py-0.5 space-y-1">
                      <h4 className="text-xs font-medium text-[#111110] dark:text-[#f4f4f5]">
                        Authentication Required
                      </h4>
                      <p className="text-xs text-[#666661] dark:text-[#8e8e93] leading-relaxed">
                        Provide your API key in the{" "}
                        <code className="font-mono text-[#111110] dark:text-[#f4f4f5]">
                          x-api-key
                        </code>{" "}
                        header or as a Bearer token in{" "}
                        <code className="font-mono text-[#111110] dark:text-[#f4f4f5]">
                          Authorization
                        </code>
                        .
                      </p>
                    </div>
                  )}

                  {Object.keys(selectedEndpoint.requestBody).length > 0 && (
                    <div className="space-y-3">
                      <h3 className="text-[11px] font-mono tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] uppercase">
                        Request Parameters
                      </h3>
                      <div className="border-y border-black/[0.09] dark:border-white/[0.09] overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-black/[0.09] dark:border-white/[0.09]">
                              <th className="py-2.5 pr-4 font-mono font-medium uppercase text-[#9a9a94] dark:text-[#52525b]">
                                Parameter
                              </th>
                              <th className="py-2.5 pr-4 font-mono font-medium uppercase text-[#9a9a94] dark:text-[#52525b]">
                                Type
                              </th>
                              <th className="py-2.5 font-mono font-medium uppercase text-[#9a9a94] dark:text-[#52525b]">
                                Required
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-black/[0.08] dark:divide-white/[0.08]">
                            {Object.entries(selectedEndpoint.requestBody).map(([name, schema]) => (
                              <tr key={name}>
                                <td className="py-3 pr-4">
                                  <span className="font-mono font-medium text-[#111110] dark:text-[#f4f4f5]">
                                    {name}
                                  </span>
                                  <p className="text-xs text-[#666661] dark:text-[#8e8e93] mt-0.5 leading-relaxed">
                                    {schema.description}
                                  </p>
                                </td>
                                <td className="py-3 pr-4 font-mono text-[#666661] dark:text-[#8e8e93]">
                                  {schema.type}
                                </td>
                                <td className="py-3 font-mono text-[11px]">
                                  <span
                                    className={
                                      schema.required
                                        ? "text-[#111110] dark:text-[#f4f4f5]"
                                        : "text-[#9a9a94] dark:text-[#52525b]"
                                    }
                                  >
                                    {schema.required ? "required" : "optional"}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[11px] font-mono tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] uppercase">
                        Response (200 OK)
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          copyToClipboard(
                            JSON.stringify(selectedEndpoint.responses["200"].example, null, 2),
                          )
                        }
                        className="text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors cursor-pointer"
                        aria-label="Copy response JSON"
                      >
                        {copiedText ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    <pre className="border-y border-black/[0.09] dark:border-white/[0.09] py-4 font-mono text-xs text-[#111110] dark:text-[#d4d4d8] overflow-x-auto select-text leading-relaxed">
                      {JSON.stringify(selectedEndpoint.responses["200"].example, null, 2)}
                    </pre>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {selectedEndpoint.auth && (
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-mono tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] uppercase block">
                        API Key (x-api-key)
                      </label>
                      <input
                        type="password"
                        placeholder="Enter x-api-key..."
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-md border border-black/[0.12] dark:border-white/[0.12] hover:border-black/[0.24] dark:hover:border-white/[0.24] focus:border-[#111110] dark:focus:border-[#f4f4f5] bg-transparent text-xs font-mono text-[#111110] dark:text-[#f4f4f5] placeholder-[#9a9a94] dark:placeholder-[#52525b] outline-none transition-colors"
                      />
                      <p className="text-[11px] text-[#9a9a94] dark:text-[#52525b]">
                        Create an API key from the{" "}
                        <code className="font-mono">/dashboard/api-keys</code> console.
                      </p>
                    </div>
                  )}

                  {Object.keys(selectedEndpoint.requestBody).length > 0 && (
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <label className="text-[11px] font-mono tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] uppercase">
                          Request JSON Body
                        </label>
                        {!isValidJson && (
                          <span className="text-[11px] text-red-500 font-mono flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" /> Invalid JSON
                          </span>
                        )}
                      </div>
                      <textarea
                        rows={8}
                        value={requestJson}
                        onChange={(e) => handleJsonChange(e.target.value)}
                        className={`w-full p-3.5 rounded-md bg-transparent border font-mono text-xs text-[#111110] dark:text-[#f4f4f5] outline-none transition-colors ${
                          isValidJson
                            ? "border-black/[0.12] dark:border-white/[0.12] hover:border-black/[0.24] dark:hover:border-white/[0.24] focus:border-[#111110] dark:focus:border-[#f4f4f5]"
                            : "border-red-500"
                        }`}
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={runTestRequest}
                    disabled={!isValidJson || isLoading}
                    className="inline-flex items-center justify-center gap-2 py-2 px-4 rounded bg-[#111110] text-[#fafaf9] dark:bg-[#f4f4f5] dark:text-[#080809] hover:opacity-90 disabled:opacity-50 text-[13px] font-medium transition-opacity cursor-pointer"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Send request</span>
                      </>
                    )}
                  </button>

                  {(responseStatus !== null || responseBody !== null) && (
                    <div className="space-y-3 pt-6 border-t border-black/[0.09] dark:border-white/[0.09]">
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="text-[11px] tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] uppercase">
                          Response
                        </span>
                        <div className="flex items-center gap-4">
                          {executionTime !== null && (
                            <span className="text-[#666661] dark:text-[#8e8e93]">
                              {executionTime}ms
                            </span>
                          )}
                          {responseStatus !== null && (
                            <span
                              className={
                                responseStatus >= 200 && responseStatus < 300
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-red-500"
                              }
                            >
                              {responseStatus}
                            </span>
                          )}
                        </div>
                      </div>

                      <pre className="border-y border-black/[0.09] dark:border-white/[0.09] py-4 font-mono text-xs text-[#111110] dark:text-[#d4d4d8] overflow-x-auto select-text leading-relaxed max-h-96">
                        {JSON.stringify(responseBody, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Code Snippet Column */}
            <section className="xl:col-span-2">
              <div className="border-y border-black/[0.09] dark:border-white/[0.09] sticky top-20">
                <div className="border-b border-black/[0.08] dark:border-white/[0.08] flex items-center justify-between">
                  <div className="flex gap-4 text-xs font-mono">
                    {(["curl", "javascript", "python"] as LanguageTab[]).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setActiveLang(lang)}
                        className={`py-2.5 border-b-2 -mb-px transition-colors cursor-pointer ${
                          activeLang === lang
                            ? "border-[#111110] dark:border-[#f4f4f5] text-[#111110] dark:text-[#f4f4f5]"
                            : "border-transparent text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
                        }`}
                      >
                        {lang === "javascript" ? "JS" : lang === "python" ? "Python" : "cURL"}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(codeSnippets[activeLang])}
                    className="p-1.5 text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors cursor-pointer"
                    title="Copy Code"
                    aria-label="Copy snippet"
                  >
                    {copiedText ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <pre className="py-4 font-mono text-[11px] text-[#666661] dark:text-[#d4d4d8] select-text overflow-x-auto leading-relaxed whitespace-pre min-h-60 max-h-[500px]">
                  {codeSnippets[activeLang]}
                </pre>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
