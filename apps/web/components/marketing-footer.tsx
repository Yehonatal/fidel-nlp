"use client";

export default function MarketingFooter() {
  return (
    <footer className="border-t border-black/[0.08] dark:border-white/[0.08] py-10 text-[13px] text-[#9a9a94] dark:text-[#52525b]">
      <div className="max-w-5xl mx-auto px-6 sm:px-10 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span>&copy; {new Date().getFullYear()} Fidel Tools</span>
          <span>&middot;</span>
          <span>Fidel NLP</span>
          <span>&middot;</span>
          <span>MIT License</span>
        </div>
        <div className="flex items-center gap-5">
          <span className="font-mono text-xs">api.fidel.tools</span>
          <a
            href="https://github.com/Yehonatal/fidel-nlp"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors"
          >
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
