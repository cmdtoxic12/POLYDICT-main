import { createAuthClient } from "better-auth/react";

// Use the current page origin so production auth requests always follow HTTPS
// and preview deployments automatically use their own host.
export const authClient = createAuthClient();
