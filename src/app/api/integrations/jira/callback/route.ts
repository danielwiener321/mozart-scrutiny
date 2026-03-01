import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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
  const tokenRes = await fetch("https://auth.atlassian.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "authorization_code",
      client_id: process.env.JIRA_CLIENT_ID,
      client_secret: process.env.JIRA_CLIENT_SECRET,
      code,
      redirect_uri: `${request.nextUrl.origin}/api/integrations/jira/callback`,
    }),
  });

  const tokenData = await tokenRes.json();

  if (!tokenData.access_token) {
    return NextResponse.redirect(
      `${request.nextUrl.origin}/dashboard/projects/${projectId}/integrations?error=token_exchange_failed`
    );
  }

  // Fetch accessible resources (cloud IDs)
  const resourcesRes = await fetch(
    "https://api.atlassian.com/oauth/token/accessible-resources",
    {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/json",
      },
    }
  );
  const resources = resourcesRes.ok ? await resourcesRes.json() : [];
  const primarySite = Array.isArray(resources) ? resources[0] : null;

  // Fetch projects from the first accessible site
  let jiraProjects: Array<{ id: string; key: string; name: string }> = [];
  if (primarySite?.id) {
    const projRes = await fetch(
      `https://api.atlassian.com/ex/jira/${primarySite.id}/rest/api/3/project/search?maxResults=20`,
      {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          Accept: "application/json",
        },
      }
    );
    if (projRes.ok) {
      const projData = await projRes.json();
      jiraProjects = (projData.values || []).map(
        (p: { id: string; key: string; name: string }) => ({
          id: p.id,
          key: p.key,
          name: p.name,
        })
      );
    }
  }

  // Upsert integration
  const { error: upsertError } = await supabase
    .from("integrations")
    .upsert(
      {
        project_id: projectId,
        provider: "jira",
        access_token_encrypted: tokenData.access_token,
        config: {
          cloud_id: primarySite?.id || null,
          site_name: primarySite?.name || null,
          site_url: primarySite?.url || null,
          refresh_token: tokenData.refresh_token || null,
          projects: jiraProjects,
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
    `${request.nextUrl.origin}/dashboard/projects/${projectId}/integrations?success=jira`
  );
}
