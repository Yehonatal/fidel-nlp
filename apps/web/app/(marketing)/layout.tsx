import MarketingHeader from "@/components/marketing-header";
import MarketingFooter from "@/components/marketing-footer";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#fafaf9] dark:bg-[#080809] text-[#111110] dark:text-[#f4f4f5] flex flex-col font-sans transition-colors duration-200">
      <MarketingHeader />
      <div className="flex-grow flex flex-col">{children}</div>
      <MarketingFooter />
    </div>
  );
}
