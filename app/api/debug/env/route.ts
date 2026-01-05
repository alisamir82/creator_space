import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  const tokenId = process.env.MUX_TOKEN_ID ?? "";
  const tokenSecret = process.env.MUX_TOKEN_SECRET ?? "";

  return NextResponse.json({
    hasTokenId: tokenId.length > 0,
    tokenIdLength: tokenId.length,
    hasTokenSecret: tokenSecret.length > 0,
    tokenSecretLength: tokenSecret.length,
    tokenIdPrefix: tokenId.slice(0, 4),
    tokenSecretPrefix: tokenSecret.slice(0, 4),
  });
}
