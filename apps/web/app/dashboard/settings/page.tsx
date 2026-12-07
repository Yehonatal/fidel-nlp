import { getRequiredSession } from "@/lib/session";
import SettingsClient from "./settings-client";

export default async function SettingsPage() {
  const session = await getRequiredSession();
  const user = {
    name: session.user.name,
    email: session.user.email,
  };

  return (
    <div className="max-w-5xl mx-auto py-10 px-6 sm:px-10 animate-fade-in font-sans">
      <div className="text-[11px] text-[#9a9a94] dark:text-[#52525b] font-mono uppercase tracking-[0.08em] mb-3">
        Console / Settings
      </div>

      <div className="border-b border-black/[0.09] dark:border-white/[0.09] pb-6 mb-8">
        <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.025em] text-[#111110] dark:text-[#f4f4f5]">
          Settings
        </h1>
        <p className="text-sm text-[#666661] dark:text-[#8e8e93] mt-1">
          Manage your developer profile, password, and workspace preferences.
        </p>
      </div>

      <SettingsClient user={user} />
    </div>
  );
}
