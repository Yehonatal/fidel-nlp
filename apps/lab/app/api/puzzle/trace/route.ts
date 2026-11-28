import { type NextRequest, NextResponse } from "next/server";
import { callFidelApi } from "@/lib/api-client";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const date = searchParams.get("date") || "";
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: "Invalid date format" }, { status: 400 });
    }

    const endpoint = date
      ? `/puzzle/daily/trace?date=${encodeURIComponent(date)}`
      : `/puzzle/daily/trace`;
    const data = await callFidelApi(endpoint, {
      method: "GET",
    });

    const payload = data?.payload
      ? {
          input: data.payload.input,
          targetOutput: data.payload.targetOutput,
          stepsCount: Array.isArray(data.payload.steps) ? data.payload.steps.length : 0,
        }
      : data?.payload;

    return NextResponse.json({ ...data, payload });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "An error occurred" }, { status: 500 });
  }
}
