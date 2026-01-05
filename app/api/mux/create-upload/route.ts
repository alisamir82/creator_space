import Mux from "@mux/mux-node";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const mux = new Mux({
  tokenId: process.env.MUX_TOKEN_ID!,
  tokenSecret: process.env.MUX_TOKEN_SECRET!,
});

export async function POST() {
  try {
    console.log("MUX_TOKEN_ID present:", !!process.env.MUX_TOKEN_ID);
    console.log("MUX_TOKEN_SECRET present:", !!process.env.MUX_TOKEN_SECRET);
    const upload = await mux.video.uploads.create({
      new_asset_settings: {
        playback_policy: ["public"],
      },
      cors_origin: "*",
    });

    return NextResponse.json({
      uploadUrl: upload.url,
      uploadId: upload.id,
    });
  } catch (e: any) {
  console.error("MUX create-upload error:", e);

  const muxMsg =
    e?.error?.messages?.[0] ||
    e?.messages?.[0] ||
    e?.message ||
    "Failed to create upload";

  return NextResponse.json(
    {
      error: muxMsg,
      raw: e?.error ?? e,
    },
    { status: 500 }
  );
}
}
