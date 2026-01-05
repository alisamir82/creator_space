import Mux from "@mux/mux-node";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const mux = new Mux({
  tokenId: process.env.MUX_TOKEN_ID!,
  tokenSecret: process.env.MUX_TOKEN_SECRET!,
});

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const uploadId = searchParams.get("uploadId");

    if (!uploadId) {
      return NextResponse.json({ error: "Missing uploadId" }, { status: 400 });
    }

    // 1) Check the upload
    const upload = await mux.video.uploads.retrieve(uploadId);

    // If Mux hasn't attached an asset yet, keep waiting
    const assetId = (upload as any).asset_id;
    if (!assetId) {
      return NextResponse.json({ ready: false, stage: "waiting_for_asset" });
    }

    // 2) Retrieve the asset and pick the PUBLIC playback id
    const asset = await mux.video.assets.retrieve(assetId);

    const publicPlayback = (asset as any).playback_ids?.find(
      (p: any) => p.policy === "public"
    )?.id;

    if (!publicPlayback) {
      // asset exists but no public playback id found yet
      return NextResponse.json({ ready: false, stage: "no_public_playback_id_yet" });
    }

    // Optional: consider the asset ready when it's "ready"
    const status = (asset as any).status;
    const ready = status === "ready";

    return NextResponse.json({
      ready,
      stage: status,
      playbackId: publicPlayback,
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message ?? "Failed to check upload status" },
      { status: 500 }
    );
  }
}
