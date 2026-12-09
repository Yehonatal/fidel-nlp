import { getRequiredSession } from "@/lib/session";
import PlaygroundClient from "./playground-client";

export default async function PlaygroundPage() {
  await getRequiredSession();

  return (
    <div className="w-full py-8 px-6 sm:px-10 animate-fade-in font-sans flex flex-col h-[calc(100vh-1rem)]">
      <div className="text-[11px] text-[#9a9a94] dark:text-[#52525b] font-mono uppercase tracking-[0.08em] mb-2 shrink-0">
        Console / Playground
      </div>

      <div className="border-b border-black/[0.09] dark:border-white/[0.09] pb-4 mb-5 shrink-0">
        <h1 className="text-2xl font-medium tracking-[-0.025em] text-[#111110] dark:text-[#f4f4f5]">
          Execution Console
        </h1>
        <p className="text-xs text-[#666661] dark:text-[#8e8e93] mt-1">
          Test Amharic NLP preprocessing workflows in real time.
        </p>
      </div>

      <PlaygroundClient />
    </div>
  );
}
