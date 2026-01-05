"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { PointerLockControls } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import Hls from "hls.js";
import { useTexture } from "@react-three/drei";


const PLAYLIST_KEY = "creatorSpace_playlist_v1";
const LAYOUT_KEY = "creatorSpace_layout_v1";









function TakeoverPlayer({
  playbackId,
  onClose,
}: {
  playbackId: string | null;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!playbackId) return;

    const video = videoRef.current;
    if (!video) return;

    const hlsUrl = `https://stream.mux.com/${playbackId}.m3u8`;

    // Safari supports HLS natively
    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = hlsUrl;
      video.play().catch(() => {});
      return;
    }

    // Other browsers: use hls.js
    if (Hls.isSupported()) {
      const hls = new Hls({
        // good defaults for MVP
        lowLatencyMode: true,
      });

      hls.loadSource(hlsUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => {});
      });

      return () => {
        hls.destroy();
      };
    }
  }, [playbackId]);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 20,
        background: "black",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <button
        onMouseDown={(e) => e.stopPropagation()}
        onClick={onClose}
        style={{
          alignSelf: "flex-start",
          margin: 16,
          padding: "10px 14px",
          borderRadius: 10,
          border: "1px solid rgba(255,255,255,0.2)",
          background: "rgba(255,255,255,0.08)",
          color: "white",
          cursor: "pointer",
        }}
      >
        ← Back to room (Esc)
      </button>

      


      <div style={{ flex: 1, display: "grid", placeItems: "center" }}>
        {!playbackId ? (
          <div style={{ color: "white", opacity: 0.9 }}>
            No video selected yet. Upload a video first.
          </div>
        ) : (
          <video
            ref={videoRef}
            controls
            playsInline
            style={{
              width: "min(1200px, 92vw)",
              height: "auto",
              maxHeight: "80vh",
              background: "black",
            }}
          />
        )}
      </div>
    </div>
  );
}

function UploadPanel({
  onPlaybackReady,
}: {
  onPlaybackReady: (playbackId: string) => void;
}) {
  const [status, setStatus] = useState<string>("");

  async function pollForPlaybackId(uploadId: string) {
    setStatus("Processing on Mux...");

    // Poll for ~2 minutes
    for (let i = 0; i < 60; i++) {
      const res = await fetch(
        `/api/mux/upload-status?uploadId=${encodeURIComponent(uploadId)}`
      );
      const data = await res.json();

      if (data?.ready && data?.playbackId) {
        setStatus("Ready ✅");
        onPlaybackReady(data.playbackId);
        return;
      }

      setStatus(`Processing... (${data?.stage ?? "waiting"})`);
      await new Promise((r) => setTimeout(r, 2000));
    }

    setStatus("Still processing. Try again shortly.");
  }

  async function handleUpload(file: File) {
    setStatus("Requesting upload URL...");

    // 1) Ask server for direct upload URL
    const res = await fetch("/api/mux/create-upload", {
      method: "POST",
    });

    if (!res.ok) {
  const err = await res.json().catch(() => ({}));
  setStatus(err?.error ? `Upload blocked: ${err.error}` : "Failed to create upload URL");
  return;
}

    const { uploadUrl, uploadId } = await res.json();

    // 2) Upload MP4 directly to Mux
    setStatus("Uploading video...");
    const uploadRes = await fetch(uploadUrl, {
      method: "PUT",
      body: file,
    });

    if (!uploadRes.ok) {
      setStatus("Upload failed");
      return;
    }

    // 3) Poll Mux until playbackId exists
    await pollForPlaybackId(uploadId);
  }

  return (
    <div
  style={{
    padding: 12,
    borderRadius: 14,
    background: "rgba(0,0,0,0.78)",
    border: "1px solid rgba(255,255,255,0.12)",
    boxShadow: "0 12px 30px rgba(0,0,0,0.35)",
    backdropFilter: "blur(8px)",
    WebkitBackdropFilter: "blur(8px)",
    color: "white",
    width: 340,
  }}
>
      <div style={{ fontWeight: 700 }}>Upload MP4</div>

      <input
        type="file"
        accept="video/mp4"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleUpload(file);
        }}
        style={{ marginTop: 10 }}
      />

      <div style={{ marginTop: 10, fontSize: 13 }}>{status}</div>
    </div>
  );
}


function Room() {
  return (
    <group>
      {/* Floor */}
      <mesh receiveShadow rotation-x={-Math.PI / 2} position={[0, 0, 0]}>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial />
      </mesh>

      {/* Ceiling */}
      <mesh rotation-x={Math.PI / 2} position={[0, 4, 0]}>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial />
      </mesh>

      {/* Back wall */}
      <mesh position={[0, 2, -10]}>
        <planeGeometry args={[20, 4]} />
        <meshStandardMaterial />
      </mesh>

      {/* Front wall */}
      <mesh rotation-y={Math.PI} position={[0, 2, 10]}>
        <planeGeometry args={[20, 4]} />
        <meshStandardMaterial />
      </mesh>

      {/* Left wall */}
      <mesh rotation-y={Math.PI / 2} position={[-10, 2, 0]}>
        <planeGeometry args={[20, 4]} />
        <meshStandardMaterial />
      </mesh>

      {/* Right wall */}
      <mesh rotation-y={-Math.PI / 2} position={[10, 2, 0]}>
        <planeGeometry args={[20, 4]} />
        <meshStandardMaterial />
      </mesh>
    </group>
  );
}

function Lights() {
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 8, 5]} intensity={1.4} />
    </>
  );
}

type KeyMap = Record<string, boolean>;

function useKeyMap() {
  const keys = useRef<KeyMap>({});

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keys.current[e.code] = true;
    };
    const up = (e: KeyboardEvent) => {
      keys.current[e.code] = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  return keys;
}

function clampPlayerToRoom(camera: THREE.Camera) {
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.y = 1.6; // keep head height constant for now
  cam.position.x = THREE.MathUtils.clamp(cam.position.x, -9, 9);
  cam.position.z = THREE.MathUtils.clamp(cam.position.z, -9, 9);
}

/**
 * PlayerController
 * - Uses PointerLockControls for rotation + movement helpers (moveForward/moveRight)
 * - Uses R3F useFrame for smooth WASD every frame
 * - Can be disabled when "focus mode" is active
 */
function PlayerController({
  controlsRef,
  enabled,
}: {
  controlsRef: React.MutableRefObject<any>;
  enabled: boolean;
}) {
  const keys = useKeyMap();

  const speed = useMemo(() => 4.0, []); // meters per second

  useFrame(({ camera }, delta) => {
    const controls = controlsRef.current;
    if (!enabled) return;
    if (!controls) return;

    // PointerLockControls only moves when locked; if not locked, skip movement
    // drei's PointerLockControls wraps three's controls and exposes `.isLocked`
    if (!controls.isLocked) return;

    const forward = (keys.current["KeyW"] ? 1 : 0) - (keys.current["KeyS"] ? 1 : 0);
    const right = (keys.current["KeyD"] ? 1 : 0) - (keys.current["KeyA"] ? 1 : 0);

    if (forward !== 0) controls.moveForward(forward * speed * delta);
    if (right !== 0) controls.moveRight(right * speed * delta);

    clampPlayerToRoom(camera);
  });

  return null;
}



type ScreenObject = {
  id: string;
  pos: [number, number, number];
  rot?: [number, number, number];
  size?: [number, number]; // width, height
  playbackId?: string | null;
  thumbUrl?: string | null;
};

function VideoScreen({
  screen,
  onFocus,
  editMode,
  selected,
  onSelect,
}: {
  screen: ScreenObject;
  onFocus: (playbackId: string) => void;
  editMode: boolean;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const w = screen.size?.[0] ?? 4;
  const h = screen.size?.[1] ?? 2.25;

  const [tex, setTex] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    let cancelled = false;
    setTex(null);

    if (!screen.thumbUrl) return;

    const loader = new THREE.TextureLoader();
    loader.load(
      screen.thumbUrl,
      (t) => {
        if (cancelled) return;
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        setTex(t);
      },
      undefined,
      () => {
        if (cancelled) return;
        setTex(null);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [screen.thumbUrl]);

  return (
    <group
      position={screen.pos}
      rotation={screen.rot ?? [0, 0, 0]}
      onClick={(e) => {
  e.stopPropagation();

  if (editMode) {
    onSelect(screen.id);
    return;
  }

  if (screen.playbackId) onFocus(screen.playbackId);
}}
    >
      {/* Screen surface */}
      <mesh position={[0, 0, 0.003]}>
        <planeGeometry args={[w, h]} />
        {tex ? (
          <meshBasicMaterial map={tex} toneMapped={false} />
        ) : (
          <meshStandardMaterial color="black" roughness={0.6} />
        )}
      </mesh>

      {/* Bezel */}
      <mesh position={[0, 0, 0.001]}>
        <planeGeometry args={[w + 0.25, h + 0.25]} />
        <meshStandardMaterial color="#1f1f1f" roughness={0.95} />
      </mesh>

      {/* Outer edge */}
      <mesh position={[0, 0, 0.002]}>
        <planeGeometry args={[w + 0.32, h + 0.32]} />
        <meshStandardMaterial color="#555" roughness={0.8} />
      </mesh>

        

      {/* Selection outline (only in edit mode) */}
      {editMode && (
        <mesh position={[0, 0, 0.004]}>
          <planeGeometry args={[w + 0.42, h + 0.42]} />
          <meshBasicMaterial
            color={selected ? "#00e5ff" : "#ffffff"}
            transparent
            opacity={selected ? 0.45 : 0.12}
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  );
}

function muxThumb(playbackId: string, timeSec = 2, width = 640) {
  const id = (playbackId ?? "").trim();
  // Use .jpg (more common) — .png also works, but keep consistent
  return `https://image.mux.com/${id}/thumbnail.jpg?time=${timeSec}&width=${width}`;
}

function buildDefaultScreens(): ScreenObject[] {
  return [
    { id: "main",  pos: [0, 1.7, -6],  rot: [0, 0, 0],           size: [5.2, 2.9] },
    { id: "left",  pos: [-6, 1.7, -4], rot: [0, Math.PI / 3, 0], size: [3.6, 2.0] },
    { id: "right", pos: [6, 1.7, -4],  rot: [0, -Math.PI / 3, 0],size: [3.6, 2.0] },
  ];
}





export default function Page() {
  const [focused, setFocused] = useState(false);
  const controlsRef = useRef<any>(null);
  const [playlist, setPlaylist] = useState<string[]>([]);
  const [focusedPlaybackId, setFocusedPlaybackId] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [layoutScreens, setLayoutScreens] = useState<ScreenObject[]>(() => buildDefaultScreens());
  const [activeSlot, setActiveSlot] = useState<"main" | "left" | "right">("main");



  
  const enrichedScreens = useMemo(() => {
  const p0 = playlist[0] ?? null;
  const p1 = playlist[1] ?? null;
  const p2 = playlist[2] ?? null;

  const byId: Record<string, string | null> = { main: p0, left: p1, right: p2 };

  return layoutScreens.map((s) => {
    const pid = byId[s.id] ?? null;
    return {
      ...s,
      playbackId: pid,
      thumbUrl: pid ? muxThumb(pid, 2, 800) : null,
    };
  });
}, [layoutScreens, playlist]);



// Helper to generate a Mux thumbnail (frame at ~2 seconds)


// Assign playlist items to screens









  useEffect(() => {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (Array.isArray(saved)) setLayoutScreens(saved);
  } catch {}
}, []);

useEffect(() => {
  try {
    localStorage.setItem(LAYOUT_KEY, JSON.stringify(layoutScreens));
  } catch {}
}, [layoutScreens]);

  useEffect(() => {
  try {
    const raw = localStorage.getItem(PLAYLIST_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (Array.isArray(saved)) setPlaylist(saved.filter((x) => typeof x === "string" && x.trim().length > 0));
  } catch {}
}, []);

useEffect(() => {
  try {
    localStorage.setItem(PLAYLIST_KEY, JSON.stringify(playlist));
  } catch {}
}, [playlist]);

useEffect(() => {
  const onKey = (e: KeyboardEvent) => {
    // Toggle edit mode (E)
    if (e.key.toLowerCase() === "e") {
      setEditMode((v) => !v);
      return;
    }

    if (!editMode) return;

    // ESC exits edit mode
    if (e.key === "Escape") {
      setEditMode(false);
      setSelectedId(null);
      return;
    }

    if (!selectedId) return;

    const moveStep = e.shiftKey ? 0.5 : 0.2;
    const rotStep = e.shiftKey ? 0.15 : 0.08;
    const sizeStep = e.shiftKey ? 0.25 : 0.12;

    // Default: keep aspect ratio.
    // Hold Alt to resize independently (height-only / width-only).
    const keepAspect = !e.altKey;

    setLayoutScreens((prev) =>
      prev.map((s) => {
        if (s.id !== selectedId) return s;

        // IMPORTANT: CLONE arrays (prevents “no re-render until refresh”)
        const pos: [number, number, number] = [...s.pos];
        const rot: [number, number, number] = [...(s.rot ?? [0, 0, 0])];
        const size: [number, number] = [...(s.size ?? [4, 2.25])];

        const ratio = size[0] / size[1]; // current aspect ratio

        // ---- Move: arrows = X/Z, PageUp/PageDown = Y ----
        if (e.key === "ArrowLeft") pos[0] -= moveStep;
        if (e.key === "ArrowRight") pos[0] += moveStep;
        if (e.key === "ArrowUp") pos[2] -= moveStep;
        if (e.key === "ArrowDown") pos[2] += moveStep;
        if (e.key === "PageUp") pos[1] += moveStep;
        if (e.key === "PageDown") pos[1] -= moveStep;

        // ---- Rotate: Q / R around Y ----
        if (e.key.toLowerCase() === "q") rot[1] += rotStep;
        if (e.key.toLowerCase() === "r") rot[1] -= rotStep;

        // ---- Resize width: [ / ] ----
        if (e.key === "[" || e.key === "]") {
          const dw = e.key === "[" ? -sizeStep : sizeStep;
          const newW = Math.max(0.8, size[0] + dw);

          if (keepAspect) {
            size[0] = newW;
            size[1] = Math.max(0.6, newW / ratio);
          } else {
            size[0] = newW; // independent width-only
          }
        }

        // ---- Resize height: - / =  (NOTE: "+" is Shift+"=" so it should behave like "=") ----
        if (e.key === "-" || e.key === "=" || e.key === "+") {
          const dh = e.key === "-" ? -sizeStep : sizeStep;
          const newH = Math.max(0.6, size[1] + dh);

          if (keepAspect) {
            size[1] = newH;
            size[0] = Math.max(0.8, newH * ratio);
          } else {
            size[1] = newH; // independent height-only
          }
        }

        // Clamp so you can’t lose them
        pos[0] = THREE.MathUtils.clamp(pos[0], -9.5, 9.5);
        pos[1] = THREE.MathUtils.clamp(pos[1], 0.6, 3.4);
        pos[2] = THREE.MathUtils.clamp(pos[2], -9.5, 9.5);

        return { ...s, pos, rot, size };
      })
    );
  };

  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
}, [editMode, selectedId]);




  return (
    <div style={{ height: "100vh", width: "100vw" }}>
      
      {/* Helper overlay */}

      {/* Right-side HUD stack */}
{!focused && editMode &&(
  <div
    style={{
      position: "fixed",
  right: 16,
  top: 16,
  zIndex: 10,
  display: "flex",
  flexDirection: "column",
  gap: 12,
  alignItems: "flex-end",
  pointerEvents: "auto",
    }}
  >
    {/* Upload */}
    <UploadPanel
      onPlaybackReady={(id) => {
        setPlaylist((prev) => {
          const next = [id, ...prev.filter((x) => x !== id)].slice(0, 20);
          const targetIndex = activeSlot === "main" ? 0 : activeSlot === "left" ? 1 : 2;
          if (next.length <= targetIndex) return next;
          const arr = [...next];
          const newest = arr.shift()!;
          arr.splice(targetIndex, 0, newest);
          return arr.slice(0, 20);
        });
      }}
    />

    {/* ✅ Creator Panel */}
<div
  style={{
    padding: 12,
    borderRadius: 14,
    background: "rgba(0,0,0,0.78)",
    border: "1px solid rgba(255,255,255,0.12)",
    boxShadow: "0 12px 30px rgba(0,0,0,0.35)",
    backdropFilter: "blur(8px)",
    WebkitBackdropFilter: "blur(8px)",
    color: "white",
    width: 340,
    fontSize: 13,
  }}
>
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
    <div style={{ fontWeight: 800 }}>Creator Panel</div>

    {/* Close panels (mouse-only) */}
    <button
      onMouseDown={(e) => e.stopPropagation()}
      onClick={() => setEditMode(false)}
      style={{
        padding: "6px 10px",
        borderRadius: 10,
        border: "1px solid rgba(255,255,255,0.18)",
        background: "rgba(255,255,255,0.08)",
        color: "white",
        cursor: "pointer",
        fontWeight: 700,
      }}
    >
      Close
    </button>
  </div>

  {/* Upload target */}
  <div style={{ opacity: 0.9, marginBottom: 6 }}>Next upload goes to:</div>
  <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
    {(["main", "left", "right"] as const).map((k) => (
      <button
        key={k}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={() => setActiveSlot(k)}
        style={{
          flex: 1,
          padding: "8px 10px",
          borderRadius: 10,
          border: "1px solid rgba(255,255,255,0.18)",
          background: activeSlot === k ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.08)",
          color: "white",
          cursor: "pointer",
          fontWeight: 700,
        }}
      >
        {k.toUpperCase()}
      </button>
    ))}
  </div>

  {/* Assign videos to screens */}
  <div style={{ fontWeight: 700, marginBottom: 6 }}>Assign saved videos</div>

  {(["main", "left", "right"] as const).map((slot, idx) => {
    const current = playlist[idx] ?? "";
    return (
      <div
        key={slot}
        style={{ display: "grid", gridTemplateColumns: "70px 1fr", gap: 8, marginBottom: 8 }}
      >
        <div style={{ opacity: 0.85, alignSelf: "center" }}>{slot}:</div>
        <select
          value={current || ""}
          onChange={(e) => {
            const pid = e.target.value;
            if (!pid) return;

            setPlaylist((prev) => {
              const unique = Array.from(new Set(prev));
              if (!unique.includes(pid)) unique.unshift(pid);

              const reordered = unique.filter((x) => x !== pid);
              reordered.splice(idx, 0, pid);

              return reordered.slice(0, 20);
            });
          }}
          style={{
            width: "100%",
            padding: "8px 10px",
            borderRadius: 10,
            border: "1px solid rgba(255,255,255,0.18)",
            background: "rgba(255,255,255,0.08)",
            color: "white",
          }}
        >
          <option value="" disabled>
            (empty)
          </option>
          {playlist.map((pid, i) => (
            <option key={pid} value={pid}>
              {i === 0 ? "NEWEST — " : ""}{pid}
            </option>
          ))}
        </select>
      </div>
    );
  })}

  {/* Remove single video */}
  <div style={{ marginTop: 10 }}>
    <div style={{ fontWeight: 700, marginBottom: 6 }}>Remove a video</div>
    <select
      defaultValue=""
      onChange={(e) => {
        const pid = e.target.value;
        if (!pid) return;
        setPlaylist((prev) => prev.filter((x) => x !== pid));
        e.currentTarget.value = "";
      }}
      style={{
        width: "100%",
        padding: "8px 10px",
        borderRadius: 10,
        border: "1px solid rgba(255,255,255,0.18)",
        background: "rgba(255,255,255,0.08)",
        color: "white",
      }}
    >
      <option value="" disabled>
        Choose a video…
      </option>
      {playlist.map((pid) => (
        <option key={pid} value={pid}>
          {pid}
        </option>
      ))}
    </select>

    <div style={{ opacity: 0.75, marginTop: 6, fontSize: 12 }}>
      (Removes from your saved list only — doesn’t delete from Mux.)
    </div>
  </div>

  <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
    <button
      onClick={() => {
        setPlaylist([]);
        localStorage.removeItem(PLAYLIST_KEY);
      }}
      style={{
        flex: 1,
        padding: "8px 10px",
        borderRadius: 10,
        border: "1px solid rgba(255,255,255,0.18)",
        background: "rgba(255,255,255,0.08)",
        color: "white",
        cursor: "pointer",
        fontWeight: 700,
      }}
    >
      Clear playlist
    </button>

    <button
      onMouseDown={(e) => e.stopPropagation()}
      onClick={() => {
        setLayoutScreens(buildDefaultScreens());
        localStorage.removeItem(LAYOUT_KEY);
        setSelectedId(null);
        setEditMode(false);
      }}
      style={{
        flex: 1,
        padding: "8px 10px",
        borderRadius: 10,
        border: "1px solid rgba(255,255,255,0.18)",
        background: "rgba(255,255,255,0.08)",
        color: "white",
        cursor: "pointer",
        fontWeight: 700,
      }}
    >
      Reset layout
    </button>
  </div>
</div>






    {/* ✅ Edit mode helper moved into stack (also REMOVE fixed/right/bottom) */}
    <div
      style={{
        padding: 10,
        borderRadius: 12,
        background: "rgba(0,0,0,0.55)",
        color: "white",
        fontSize: 13,
        width: 340,
        pointerEvents: "none",
      }}
    >
      <div style={{ fontWeight: 700 }}>
        Edit Mode: {editMode ? "ON" : "OFF"} (press <b>E</b>)
      </div>

      {editMode ? (
        <div style={{ opacity: 0.9, marginTop: 6, lineHeight: 1.35 }}>
          Click a screen to select • Arrows move • PageUp/Down height • Q/R rotate • +/- resize
          <br />
          Hold <b>Shift</b> for bigger steps • <b>Esc</b> exits edit mode
        </div>
      ) : (
        <div style={{ opacity: 0.85, marginTop: 6 }}>
          Tip: press <b>E</b> to reposition screens
        </div>
      )}
    </div>
  </div>
)}

      {!focused && editMode && (
        <div
          style={{
            position: "fixed",
            top: 16,
            left: 16,
            zIndex: 10,
            padding: 12,
            borderRadius: 12,
            background: "rgba(0,0,0,0.78)",
border: "1px solid rgba(255,255,255,0.12)",
boxShadow: "0 12px 30px rgba(0,0,0,0.35)",
backdropFilter: "blur(8px)",
WebkitBackdropFilter: "blur(8px)",
            color: "white",
            maxWidth: 460,
          }}
        >
          <div style={{ fontWeight: 700 }}>Creator Space</div>
          <div style={{ opacity: 0.9, marginTop: 6, lineHeight: 1.4 }}>
            Click inside the scene to lock the mouse.
            <br />
            Move with <b>WASD</b>. Click the “screen” to take over.
          </div>
        </div>
      )}
      






     {focused && (
  <TakeoverPlayer
    playbackId={focusedPlaybackId}
    onClose={() => setFocused(false)}
    />
    )}







      {/* 3D view */}

{/* Crosshair (only when not in takeover) */}
{!focused && (
  <div
    style={{
      position: "fixed",
      left: "50%",
      top: "50%",
      transform: "translate(-50%, -50%)",
      zIndex: 9,
      pointerEvents: "none",
      fontSize: 18,
      opacity: 0.9,
      color: "white",
      textShadow: "0 0 6px rgba(0,0,0,0.9)",
      userSelect: "none",
    }}
  >
    +
  </div>
)}

{/* Edit toggle button (mouse-only) */}
{!focused && (
  <button
    onMouseDown={(e) => e.stopPropagation()}
    onClick={() => {
      setEditMode((v) => {
        const next = !v;
        if (!next) setSelectedId(null); // clear selection when exiting edit mode
        return next;
      });
    }}
    style={{
      position: "fixed",
      right: 16,
      bottom: 16,
      zIndex: 11,
      padding: "10px 12px",
      borderRadius: 14,
      border: "1px solid rgba(255,255,255,0.14)",
      background: editMode ? "rgba(0,0,0,0.85)" : "rgba(0,0,0,0.65)",
      boxShadow: "0 12px 30px rgba(0,0,0,0.35)",
      backdropFilter: "blur(8px)",
      WebkitBackdropFilter: "blur(8px)",
      color: "white",
      cursor: "pointer",
      fontWeight: 800,
      letterSpacing: 0.2,
      display: "flex",
      alignItems: "center",
      gap: 8,
    }}
  >
    <span
      style={{
        width: 10,
        height: 10,
        borderRadius: 999,
        background: editMode ? "#00e5ff" : "rgba(255,255,255,0.5)",
        boxShadow: editMode ? "0 0 12px rgba(0,229,255,0.65)" : "none",
        display: "inline-block",
      }}
    />
    {editMode ? "Edit: ON" : "Edit"}
  </button>
)}


      <div style={{ height: "100%", width: "100%" }}>
        <Canvas shadows camera={{ position: [0, 1.6, 6], fov: 70 }}>
          <PointerLockControls ref={controlsRef} />
          <PlayerController controlsRef={controlsRef} enabled={!focused} />
          <Lights />
          <Room />
          {enrichedScreens.map((s) => (
  <VideoScreen
    key={s.id}
    screen={s}
    editMode={editMode}
    selected={selectedId === s.id}
    onSelect={(id) => setSelectedId(id)}
    onFocus={(pid) => {
      setFocusedPlaybackId(pid);
      setFocused(true);
    }}
  />
))}




        </Canvas>
      </div>
    </div>
  );
}
