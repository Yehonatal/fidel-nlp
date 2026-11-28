import { stem } from "@fidel-tools/core";
import amPack from "@fidel-tools/lang-am";
import { type NextRequest, NextResponse } from "next/server";
import { withApiAuth } from "@/lib/api-auth";

export async function POST(req: NextRequest) {
  return withApiAuth(req, async () => {
    let body: { word?: unknown; words?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const { word, words } = body;

    if (word && typeof word === "string") {
      if (word.length > 500) {
        return NextResponse.json(
          { error: "Word exceeds maximum length of 500 characters" },
          { status: 400 },
        );
      }
      const stemmed = stem(word, amPack);
      return NextResponse.json({ input: word, stem: stemmed, lang: "am" });
    }

    if (Array.isArray(words)) {
      if (words.length > 5_000) {
        return NextResponse.json(
          { error: "Words array exceeds maximum length of 5000" },
          { status: 400 },
        );
      }
      const stems = words.map((w: unknown) => ({
        word: w,
        stem: typeof w === "string" && w.length <= 500 ? stem(w, amPack) : null,
      }));
      return NextResponse.json({ stems, lang: "am" });
    }

    return NextResponse.json(
      { error: "Missing 'word' string or 'words' array in request body" },
      { status: 400 },
    );
  });
}
