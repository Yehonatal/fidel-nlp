import { type NextRequest, NextResponse } from "next/server";
import { MAX_LAB_TEXT_LENGTH, readBoundedJson, requireLabAuth } from "@/lib/route-guard";
import { getStems, jaccardSimilarity } from "@/lib/similarity";

export async function POST(req: NextRequest) {
  const authError = await requireLabAuth();
  if (authError) return authError;

  const { data: body, errorResponse } = await readBoundedJson<{
    textA?: unknown;
    textB?: unknown;
  }>(req);
  if (errorResponse) return errorResponse;

  try {
    const textA = body?.textA;
    const textB = body?.textB;
    if (
      typeof textA !== "string" ||
      typeof textB !== "string" ||
      textA.length > MAX_LAB_TEXT_LENGTH ||
      textB.length > MAX_LAB_TEXT_LENGTH
    ) {
      return NextResponse.json(
        { error: "Missing or invalid text inputs (textA and textB)" },
        { status: 400 },
      );
    }

    const stemsA = getStems(textA);
    const stemsB = getStems(textB);
    const setA = new Set(stemsA);
    const setB = new Set(stemsB);
    const similarity = jaccardSimilarity(setA, setB);

    const intersection = stemsA.filter((s) => setB.has(s));
    const uniqueA = stemsA.filter((s) => !setB.has(s));
    const uniqueB = stemsB.filter((s) => !setA.has(s));

    return NextResponse.json({
      similarity,
      stemsA,
      stemsB,
      intersection: Array.from(new Set(intersection)),
      uniqueA: Array.from(new Set(uniqueA)),
      uniqueB: Array.from(new Set(uniqueB)),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "An error occurred" },
      { status: 500 },
    );
  }
}
