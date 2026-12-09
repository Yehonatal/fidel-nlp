import Link from "next/link";
import ThemeToggle from "@/components/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#fafaf9] dark:bg-[#080809] text-[#111110] dark:text-[#f4f4f5] flex flex-col font-sans transition-colors duration-200">
      <header className="max-w-5xl w-full mx-auto px-6 sm:px-10 h-16 flex items-center justify-between">
        <Link href="/" className="inline-flex items-baseline gap-2.5 group">
          <span className="font-loga text-2xl font-light text-[#111110] dark:text-[#f4f4f5] select-none tracking-tight leading-none">
            ፊደል
          </span>
          <span className="text-xs font-mono tracking-wider text-[#666661] dark:text-[#8e8e93] group-hover:text-[#111110] dark:group-hover:text-[#f4f4f5] transition-colors uppercase">
            nlp
          </span>
        </Link>

        <ThemeToggle />
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[380px]">{children}</div>
      </main>

      <footer className="max-w-5xl w-full mx-auto px-6 sm:px-10 py-8 flex items-center justify-between text-xs text-[#9a9a94] dark:text-[#52525b]">
        <span>&copy; {new Date().getFullYear()} Fidel Tools</span>
        <span className="font-mono">api.fidel.tools</span>
      </footer>
    </div>
  );
}
