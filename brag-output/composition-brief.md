# Hyperframes Composition Brief: DomainFlow

## Objective
Create a polished, cinematic 22-second product launch video for **DomainFlow**, an interactive DNS resolution, TTL caching, and protocol failure simulator.

## Output
- Composition directory: `brag-output/composition/`
- Rendered video: `brag-output/brag.mp4`
- Format: landscape — 1920x1080 (30fps)
- Duration: 22s

## Source Material
- Project root: `d:\dns-simulator`
- Primary files read: `README.md`, `frontend/index.html`, `frontend/src/tokens.css`, `frontend/src/components/Logo.tsx`, `frontend/public/favicon.svg`, `frontend/src/pages/DashboardPage.tsx`, `frontend/src/pages/VisualizerPage.tsx`, `frontend/src/pages/CachePage.tsx`, `frontend/src/pages/RecordExplorerPage.tsx`, `frontend/src/pages/FailureSimulatorPage.tsx`, `frontend/src/pages/AnalyticsPage.tsx`
- Product name: DomainFlow
- Tagline / strongest claim: "Understand the internet, one DNS query at a time."
- Key UI or visual moment to recreate:
  - Browser address bar (`google.com`) launching a DNS query packet
  - DomainFlow Dashboard (KPIs + Quick Live DNS Lookup buttons: `google.com`, `youtube.com`, `github.com`, `instagram.com`)
  - 6-node DNS Resolution Visualizer (`1. Client / Browser` → `2. Recursive DNS Resolver` → `3. Root DNS Server` → `4. TLD DNS Server` → `5. Authoritative DNS Server` → `6. Final IP Address`)
  - 5 real modules: Recursive vs Iterative, DNS Cache Lab (TTL & HIT/MISS), DNS Record Explorer (`A`, `AAAA`, `CNAME`, `MX`, `NS`, `TXT`), DNS Failure Simulator (`DNS timeout`, `NXDOMAIN`, `SERVFAIL`), Analytics Dashboard
- Copy that must appear verbatim:
  - `Ever wondered how the internet finds a website?`
  - `Meet DomainFlow.`
  - `Visualize every DNS query.`
  - `Understand the internet, one DNS query at a time.`
  - `Explore DomainFlow.`

## Creative Direction
- Tone preset: `polished`
- Creative direction: Modern networking technology, clean light theme, minimal UI, sophisticated motion graphics — premium, technical, futuristic and educational.
- Interpretation: Architectural "Wayfind UI" light-theme precision with 2px `#161A26` borders, crisp `Chivo Mono` display headings, `Inter` / `JetBrains Mono` technical labels, smooth cubic-bezier motion, and animated cobalt-blue network packet paths.
- Angle: Every time you visit a website, a DNS query travels through a complex network. DomainFlow lets you see exactly how it happens.
- Hook: Dark `#161A26` to light `#F2F4F8` transition revealing a browser bar with `google.com` and a glowing DNS query packet launching rightward.
- Outro / punchline: DomainFlow logo and interface lock together with `"Understand the internet, one DNS query at a time."` and `"Explore DomainFlow."`
- Avoid:
  - Generic SaaS language
  - Abstract filler visuals
  - Unrelated visual redesign
  - Voiceover (explicitly disabled)

## Visual Identity (sRGB values converted from `tokens.css` & `Logo.tsx`)
- Background: `#F2F4F8` (`--color-paper`), `#E3E7EE` (`--color-paper-2`), `#FEFEFF` (`--color-paper-3`)
- Text: `#161A26` (`--color-ink`), `#3A4152` (`--color-ink-2`), `#646E82` (`--color-muted`)
- Accent: `#2563EB` (`--color-accent`), `#F59E0B` (`--color-accent-2`), `#10B981` (`--color-success`), `#E11D48` (`--color-error`)
- Border / Rule: `#161A26` (2px structural borders), `#C5CCD9` (`--color-rule`)
- Display font: `Chivo Mono`
- Body font: `Inter`, `JetBrains Mono`
- Visual references from the project: `DomainFlowLogo` SVG (`#2563EB` rounded square with white globe meridians & `#93C5FD` node), Wayfind 2px-bordered architectural cards (`wf-card`, `wf-plate`), 6-node React Flow topology.

## Storyboard
Use `brag-output/brag-plan.md` as the creative contract.

Scene summary:
1. **The Hook** — 3.2s (0.0s–3.2s) — Dark-to-light transition, browser address bar `google.com`, `"Ever wondered how the internet finds a website?"`, animated DNS query packet leaving browser.
2. **Product Reveal** — 3.0s (3.2s–6.2s) — DomainFlow logo + actual Dashboard UI with smooth zoom-in, `"Meet DomainFlow."`
3. **DNS Resolution** — 5.2s (6.2s–11.4s) — Actual 6-node DNS Resolution Visualizer with animated packet travelling Browser → Recursive Resolver → Root Server → TLD Server → Authoritative Server → Final IP, highlighting each stage sequentially, `"Visualize every DNS query."`
4. **Feature Showcase** — 6.0s (11.4s–17.4s) — Sequential readable showcase of Recursive vs Iterative, DNS Cache Lab (TTL & HIT/MISS), DNS Record Explorer (`A`, `AAAA`, `CNAME`, `MX`, `NS`, `TXT`), DNS Failure Simulator, and Analytics Dashboard.
5. **Final Reveal** — 4.6s (17.4s–22.0s) — Beat-locked at `17.52s`, DomainFlow interface + logo, `"Understand the internet, one DNS query at a time."`, CTA `"Explore DomainFlow."`

## Audio
- Audio role: Upbeat electronic technology bed with subtle UI sound effects (no voiceover).
- Audio arc: Energetic, clean pulse builds through the DNS hop sequence and feature cards, landing on a warm bell payoff at 17.52s and fading out smoothly to 22.0s.
- Music: `happy-beats-business-moves-vol-1-by-ende-dot-app.mp3` (120.19 BPM)
- Music treatment: `data-start="0"`, `data-duration="22"`, `data-volume="0.32"`, `data-fade-in="0.4"`, `data-fade-out="1.6"`
- Music cue guidance: `C:\Users\odath\.agents\skills\brag\assets\music\cues\happy-beats-business-moves-vol-1-by-ende-dot-app.music-cues.json` — strong cue at `17.52s`; beat grid at `7.02s, 7.52s, 8.02s, 8.52s, 9.02s, 9.52s` (Scene 3 hops) and `12.02s, 13.01s, 14.02s, 15.02s` (Scene 4 cards).
- Audio-reactive treatment: subtle — gentle RMS-driven breathing on background network grid opacity and Scene 5 hero glow (no waveform/equalizer bars).
- SFX selection guidance: low-HF-risk Kenney SFX (`interface/click_003.ogg`, `interface/click_002.ogg`, `interface/click_005.ogg`, `interface/drop_001.ogg`, `interface/switch_007.ogg`, `impact/impactSoft_medium_001.ogg`, `impact/impactBell_heavy_000.ogg`). Each overlapping SFX on its own ascending `data-track-index` (11+).
- Audio files: copied into `brag-output/composition/assets/`.
