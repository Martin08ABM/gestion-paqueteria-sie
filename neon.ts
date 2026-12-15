import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  // Declare your Neon services here
  auth: true,
  buckets: {
    // "private" is the default; use "public_read" for anonymous reads
    photos: { access: "private" },
    // Keep the previously declared bucket while checking live state with neon config plan.
    uploads: { access: "private" },
  },
  preview: {
    realtime: {
      allowedOrigins: [
        "http://localhost:3000",
        "https://gestion-paquetes-sie.vercel.app",
      ],
    },
  },
  // Branch policy: per-branch tuning
  branch: (branch) => {
    if (branch.isDefault) {
      // Default branch: no overrides, uses project defaults
      return {};
    }
    if (!branch.exists) {
      // New non-default branches: auto-expire
      // Run `neon checkout <name>` to create a new branch with these settings
      return { ttl: "7d" };
    }
    // Existing branch: no changes
    return {};
  },
});
