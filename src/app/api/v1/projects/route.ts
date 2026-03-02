import { NextRequest, NextResponse } from "next/server";
import { validateApiKey, ApiAuthError } from "@/lib/auth/api-key";
import { getProject } from "@/lib/services/project-service";

export async function GET(request: NextRequest) {
  try {
    const { userId, supabase } = await validateApiKey(
      request.headers.get("authorization")
    );

    const { data: projects, error } = await supabase
      .from("projects")
      .select("id, name, url, description, created_at, updated_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ projects: projects || [] });
  } catch (err) {
    if (err instanceof ApiAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { userId, supabase } = await validateApiKey(
      request.headers.get("authorization")
    );

    const body = await request.json();
    const { name, url, description } = body;

    if (!name) {
      return NextResponse.json({ error: "name is required" }, { status: 400 });
    }

    const { data: project, error } = await supabase
      .from("projects")
      .insert({
        user_id: userId,
        name,
        url: url || null,
        description: description || null,
      })
      .select("id, name, url, description, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    if (err instanceof ApiAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
