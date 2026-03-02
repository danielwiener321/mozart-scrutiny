import { createClient } from "@supabase/supabase-js";

/**
 * Validate a Bearer token from the Authorization header against the api_tokens table.
 * Uses the Supabase service role client to bypass RLS.
 * Returns the user_id associated with the token, or throws.
 */
export async function validateApiKey(authHeader: string | null): Promise<{
  userId: string;
  supabase: ReturnType<typeof createServiceClient>;
}> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new ApiAuthError("Missing or invalid Authorization header", 401);
  }

  const token = authHeader.slice(7);
  if (!token) {
    throw new ApiAuthError("Empty Bearer token", 401);
  }

  const supabase = createServiceClient();

  const { data, error } = await supabase
    .from("api_tokens")
    .select("user_id, revoked_at")
    .eq("token", token)
    .single();

  if (error || !data) {
    throw new ApiAuthError("Invalid API token", 401);
  }

  if (data.revoked_at) {
    throw new ApiAuthError("API token has been revoked", 401);
  }

  // Update last_used_at
  await supabase
    .from("api_tokens")
    .update({ last_used_at: new Date().toISOString() })
    .eq("token", token);

  return { userId: data.user_id, supabase };
}

function createServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export class ApiAuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
