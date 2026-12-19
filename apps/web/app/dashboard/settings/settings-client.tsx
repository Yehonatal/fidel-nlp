"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

interface SettingsClientProps {
  user: {
    name: string;
    email: string;
  };
}

export default function SettingsClient({ user }: SettingsClientProps) {
  const router = useRouter();

  const [name, setName] = useState(user.name);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  async function handleUpdateProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMsg(null);
    try {
      const { error } = await authClient.updateUser({ name });
      if (error) {
        setProfileMsg(`Failed to update profile: ${error.message || "Unknown error."}`);
        return;
      }
      setProfileMsg("Profile updated successfully.");
      router.refresh();
    } catch {
      setProfileMsg("Failed to update profile.");
    } finally {
      setProfileSaving(false);
    }
  }

  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdSaving(true);
    setPwdMsg(null);
    try {
      const { error } = await authClient.changePassword({
        currentPassword: currentPwd,
        newPassword: newPwd,
        revokeOtherSessions: true,
      });
      if (error) {
        setPwdMsg(`Failed to change password: ${error.message || "Check your current password."}`);
        return;
      }
      setPwdMsg("Password changed. Other sessions revoked.");
      setCurrentPwd("");
      setNewPwd("");
    } catch {
      setPwdMsg("Failed to change password. Check your current password.");
    } finally {
      setPwdSaving(false);
    }
  }

  const [showDelete, setShowDelete] = useState(false);
  const [deletePwd, setDeletePwd] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    try {
      const { error } = await authClient.deleteUser({ password: deletePwd });
      if (error) {
        alert(error.message || "Failed to delete account. Check your password.");
        setDeleting(false);
        return;
      }
      router.push("/");
    } catch {
      alert("Failed to delete account. Check your password.");
      setDeleting(false);
    }
  }

  const inputClass =
    "w-full px-3.5 py-2.5 rounded-md border border-black/[0.12] dark:border-white/[0.12] bg-transparent text-sm text-[#111110] dark:text-[#f4f4f5] placeholder-[#9a9a94] dark:placeholder-[#52525b] hover:border-black/[0.24] dark:hover:border-white/[0.24] focus:border-[#111110] dark:focus:border-[#f4f4f5] focus:ring-0 outline-none transition-colors";

  const btnClass =
    "px-4 py-2 rounded text-[13px] font-medium bg-[#111110] text-[#fafaf9] dark:bg-[#f4f4f5] dark:text-[#080809] hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer";

  return (
    <div className="space-y-12 font-sans max-w-xl">
      {/* Profile */}
      <section className="space-y-6">
        <h2 className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
          Profile
        </h2>
        <form onSubmit={handleUpdateProfile} className="space-y-5">
          <div className="space-y-1">
            <label className="block text-[11px] text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em] font-mono">
              Email
            </label>
            <input
              type="email"
              value={user.email}
              disabled
              className={`${inputClass} opacity-50 cursor-not-allowed`}
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="name"
              className="block text-[11px] text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em] font-mono"
            >
              Full Name
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className={inputClass}
            />
          </div>
          {profileMsg && (
            <p
              className={`text-xs flex items-center gap-1.5 ${
                profileMsg.includes("Failed")
                  ? "text-red-500"
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {!profileMsg.includes("Failed") && <Check className="w-3.5 h-3.5" />}
              <span>{profileMsg}</span>
            </p>
          )}
          <button type="submit" disabled={profileSaving} className={btnClass}>
            {profileSaving ? "Saving..." : "Save changes"}
          </button>
        </form>
      </section>

      {/* Password */}
      <section className="border-t border-black/[0.09] dark:border-white/[0.09] pt-10 space-y-6">
        <h2 className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
          Password
        </h2>
        <form onSubmit={handleChangePassword} className="space-y-5">
          <div className="space-y-1">
            <label
              htmlFor="current-password"
              className="block text-[11px] text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em] font-mono"
            >
              Current Password
            </label>
            <input
              id="current-password"
              type="password"
              value={currentPwd}
              onChange={(e) => setCurrentPwd(e.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="new-password"
              className="block text-[11px] text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em] font-mono"
            >
              New Password
            </label>
            <input
              id="new-password"
              type="password"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              required
              minLength={8}
              className={inputClass}
            />
          </div>
          {pwdMsg && (
            <p
              className={`text-xs flex items-center gap-1.5 ${
                pwdMsg.includes("Failed")
                  ? "text-red-500"
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {!pwdMsg.includes("Failed") && <Check className="w-3.5 h-3.5" />}
              <span>{pwdMsg}</span>
            </p>
          )}
          <button type="submit" disabled={pwdSaving} className={btnClass}>
            {pwdSaving ? "Updating..." : "Change password"}
          </button>
        </form>
      </section>

      {/* Danger Zone */}
      <section className="border-t border-black/[0.09] dark:border-white/[0.09] pt-10 space-y-4">
        <h2 className="text-[11px] font-mono text-red-500 uppercase tracking-[0.08em]">
          Danger Zone
        </h2>
        <p className="text-xs text-[#666661] dark:text-[#8e8e93] leading-relaxed">
          Permanently delete your account and all associated API keys and usage logs.
        </p>

        {showDelete ? (
          <div className="space-y-4 animate-fade-in">
            <input
              type="password"
              value={deletePwd}
              onChange={(e) => setDeletePwd(e.target.value)}
              placeholder="Confirm your password"
              className={inputClass}
            />
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting || !deletePwd}
                className="px-4 py-2 rounded text-[13px] font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {deleting ? "Deleting..." : "Delete account"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDelete(false);
                  setDeletePwd("");
                }}
                className="text-xs text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowDelete(true)}
            className="text-xs font-medium text-red-500 underline underline-offset-4 hover:opacity-75 transition-opacity cursor-pointer"
          >
            Delete account
          </button>
        )}
      </section>
    </div>
  );
}
