# Real 3D worlds and walk-in videos — integration guide (checked December 2026)

Architectly already does, for free and in the browser:
- **Connect rooms** on the *Whole home* plan (drag rooms until walls touch — a doorway appears).
- **Walk through** every room in first person, play an automatic tour, and
  **record the tour as a video** (WebM/MP4, downloads from the browser).

The services below add AI-generated realism on top. All need a key from the
provider, stored as a Cloudflare secret (never in the code).

| Goal | Best fit now | Cost (list price) | How it plugs in |
|---|---|---|---|
| Photorealistic still of a room | Gemini 2.5 Flash Image ("Nano Banana") or Workers AI FLUX.2 klein | Gemini ≈ $0.04 per image; FLUX uses your Workers AI daily free allowance first | Already wired: `/api/render` |
| **Walk-in video** of a room (AI, photoreal) | Google **Gemini Omni 1.2 Flash** (`gemini-omni-1.2-flash`) — replaced Veo 3.1 Preview, which Google shut down in the Gemini API on 22 Oct 2026 | ~$0.023/s at 360p, ~$0.07/s at 720p (10 s ≈ $0.70). No free tier | New `/api/video`: send the realistic picture as the **first frame** + prompt "slow walk-in camera move through this finished room, steady, no people". Long-running job: start it, poll, then return the MP4 |
| **Interactive walk** inside an AI world (steer with WASD) | Google **Genie 4** (`genie-4`) on the Interactions API | paid, streamed (WebRTC) | Seed with a 16:9 realistic picture of the room; stream into a panel. Best as a "wow" preview — it is generated, not your exact measurements |
| **Real 3D from the owner's photos / video** (digital twin) | Tencent **HY-World 2.0** (open source, WorldMirror 2.0: multi-view images or video → 3D Gaussian splats / mesh) | free weights; needs your own GPU host (e.g. RunPod, Modal) | Upload the phone video → GPU job → `.ply/.spz` splat → show it in the browser with a splat viewer next to the plan |
| Furniture photo → real 3D model (GLB) | **Tripo** API (image→3D ≈ $0.30–0.40/model) or **Meshy** (free tier CC BY 4.0) | per model | Replace the photo cut-out with the returned GLB at the same width/depth/height |

Avoid for new work: **World Labs Marble** and its API are discontinued on
8 January 2027 (no new accounts); its successor is *Atlas*.

## Suggested order
1. Keep the built-in walk-through + recorded tour as the free default.
2. Add `/api/video` with Gemini Omni Flash at 360p for drafts (≈ $0.23 per 10 s),
   720p for the final clip. One clip per room, then join them in the order of the
   home tour (the app already computes the route through the doorways).
3. When you want a true digital twin of an existing flat, add the HY-World 2.0
   GPU job behind an "Upload a walk-around video" button.

Notes
- Check the provider's current model id and request format before wiring
  (list your models with `GET https://generativelanguage.googleapis.com/v1beta/models`).
- AI video and AI worlds are *generated*: they look real but do not keep exact
  dimensions. Use the measured 3D rooms for quantities and the AI output for mood.
