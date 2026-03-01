import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const LINEAR_API = "https://api.linear.app/graphql";

export async function GET(request: NextRequest) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(
      `${request.nextUrl.origin}/login?error=unauthorized`
    );
  }

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");

  if (!code || !state) {
    return NextResponse.redirect(
      `${request.nextUrl.origin}/dashboard/integrations?error=missing_params`
    );
  }

  let projectId: string;
  try {
    const decoded = JSON.parse(Buffer.from(state, "base64").toString());
    projectId = decoded.projectId;
  } catch {
    return NextResponse.redirect(
      `${request.nextUrl.origin}/dashboard/integrations?error=invalid_state`
    );
  }

  // Exchange code for access token
  const tokenRes = await fetch("https://api.linear.app/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      client_id: process.env.LINEAR_CLIENT_ID!,
      client_secret: process.env.LINEAR_CLIENT_SECRET!,
      redirect_uri: `${request.nextUrl.origin}/api/integrations/linear/callback`,
    }),
  });

  const tokenData = await tokenRes.json();

  if (!tokenData.access_token) {
    return NextResponse.redirect(
      `${request.nextUrl.origin}/dashboard/projects/${projectId}/integrations?error=token_exchange_failed`
    );
  }

  // Fetch Linear user info and teams
  const query = `{
    viewer { id name email }
    teams { nodes { id name key description } }
  }`;

  const gqlRes = await fetch(LINEAR_API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${tokenData.access_token}`,
    },
    body: JSON.stringify({ query }),
  });

  const gqlData = gqlRes.ok ? await gqlRes.json() : null;
  const viewer = gqlData?.data?.viewer;
  const teams = gqlData?.data?.teams?.nodes || [];

  // Upsert integration
  const { error: upsertError } = await supabase
    .from("integrations")
    .upsert(
      {
        project_id: projectId,
        provider: "linear",
        access_token_encrypted: tokenData.access_token,
        config: {
          user_name: viewer?.name || null,
          user_email: viewer?.email || null,
          teams,
          connected_at: new Date().toISOString(),
        },
      },
      { onConflict: "project_id,provider" }
    );

  if (upsertError) {
    return NextResponse.redirect(
      `${request.nextUrl.origin}/dashboard/projects/${projectId}/integrations?error=save_failed`
    );
  }

  return NextResponse.redirect(
    `${request.nextUrl.origin}/dashboard/projects/${projectId}/integrations?success=linear`
  );
}
