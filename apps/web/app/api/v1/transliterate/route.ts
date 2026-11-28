import { felig_transliterate, sera_transliterate } from "@fidel-tools/core";
import amPack from "@fidel-tools/lang-am";
import { type NextRequest, NextResponse } from "next/server";
import { withApiAuth } from "@/lib/api-auth";

const MAX_TEXT_LENGTH = 100_000;

export async function POST(req: NextRequest) {
  return withApiAuth(req, async () => {
    let body: { text?: unknown; direction?: unknown; type?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const { text, direction = "am", type = "felig" } = body;

    if (!text || typeof text !== "string") {
      return NextResponse.json({ error: "Body must include { text: string }" }, { status: 400 });
    }
    if (text.length > MAX_TEXT_LENGTH) {
      return NextResponse.json(
        { error: `Text exceeds maximum length of ${MAX_TEXT_LENGTH} characters` },
        { status: 400 },
      );
    }

    const dir = direction === "en" ? "en" : "am";
    const result =
      type === "sera"
        ? sera_transliterate(text, dir, amPack)
        : felig_transliterate(text, dir, amPack);

    return NextResponse.json({
      input: text,
      direction: dir,
      type: type === "sera" ? "sera" : "felig",
      result,
      lang: "am",
    });
  });
}
