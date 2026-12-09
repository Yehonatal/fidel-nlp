import { getRequiredSession } from "@/lib/session";
import DashboardNav from "@/components/dashboard-nav";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getRequiredSession();
  const user = {
    name: session.user.name,
    email: session.user.email,
    image: session.user.image ?? null,
  };

  return (
    <div className="flex min-h-screen bg-[#fafaf9] dark:bg-[#080809] text-[#111110] dark:text-[#f4f4f5] transition-colors duration-200">
      <DashboardNav user={user} />
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
