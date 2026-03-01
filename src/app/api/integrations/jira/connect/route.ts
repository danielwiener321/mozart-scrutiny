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

  const projectId = request.nextUrl.searchParams.get("projectId");
  if (!projectId) {
    return NextResponse.json(
      { error: "projectId is required" },
      { status: 400 }
    );
  }

  // Verify project ownership
  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("user_id", user.id)
    .single();

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const clientId = process.env.JIRA_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json(
      { error: "Jira integration not configured" },
      { status: 500 }
    );
  }

  const redirectUri = `${request.nextUrl.origin}/api/integrations/jira/callback`;
  const state = Buffer.from(
    JSON.stringify({ projectId, userId: user.id })
  ).toString("base64");

  const atlassianUrl = new URL(
    "https://auth.atlassian.com/authorize"
  );
  atlassianUrl.searchParams.set("audience", "api.atlassian.com");
  atlassianUrl.searchParams.set("client_id", clientId);
  atlassianUrl.searchParams.set("scope", "read:jira-work read:jira-user write:jira-work offline_access");
  atlassianUrl.searchParams.set("redirect_uri", redirectUri);
  atlassianUrl.searchParams.set("state", state);
  atlassianUrl.searchParams.set("response_type", "code");
  atlassianUrl.searchParams.set("prompt", "consent");

  return NextResponse.redirect(atlassianUrl.toString());
}
