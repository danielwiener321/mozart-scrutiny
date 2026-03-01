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
  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
    }),
  });

  const tokenData = await tokenRes.json();

  if (tokenData.error || !tokenData.access_token) {
    return NextResponse.redirect(
      `${request.nextUrl.origin}/dashboard/projects/${projectId}/integrations?error=token_exchange_failed`
    );
  }

  // Fetch authenticated GitHub user info
  const ghUserRes = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: "application/vnd.github.v3+json",
    },
  });
  const ghUser = ghUserRes.ok ? await ghUserRes.json() : null;

  // Fetch user repos
  const reposRes = await fetch(
    "https://api.github.com/user/repos?sort=updated&per_page=20",
    {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/vnd.github.v3+json",
      },
    }
  );
  const repos = reposRes.ok ? await reposRes.json() : [];

  // Upsert integration record
  const { error: upsertError } = await supabase
    .from("integrations")
    .upsert(
      {
        project_id: projectId,
        provider: "github",
        access_token_encrypted: tokenData.access_token,
        config: {
          github_login: ghUser?.login || null,
          avatar_url: ghUser?.avatar_url || null,
          repos: Array.isArray(repos)
            ? repos.map(
                (r: {
                  full_name: string;
                  html_url: string;
                  description: string | null;
                  default_branch: string;
                }) => ({
                  full_name: r.full_name,
                  html_url: r.html_url,
                  description: r.description,
                  default_branch: r.default_branch,
                })
              )
            : [],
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
    `${request.nextUrl.origin}/dashboard/projects/${projectId}/integrations?success=github`
  );
}
