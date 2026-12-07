export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const [net, dns] = await Promise.all([import("node:net"), import("node:dns")]);
    if (typeof net.setDefaultAutoSelectFamilyAttemptTimeout === "function") {
      net.setDefaultAutoSelectFamilyAttemptTimeout(10_000);
    }
    if (typeof dns.setDefaultResultOrder === "function") {
      dns.setDefaultResultOrder("ipv4first");
    }
  }
}
