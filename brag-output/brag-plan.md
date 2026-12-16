# Brag Plan: DomainFlow

## What is this app?
DomainFlow is an interactive DNS resolution, TTL caching, and protocol failure simulator combining live `dnspython` lookups, recursive & iterative packet topology visualization, backend TTL caching, isolated failure simulation, and per-user telemetry.

## The angle
Every time you visit a website, a DNS query travels through a complex network. DomainFlow lets you see exactly how it happens — from browser stub resolver to Root, TLD, and Authoritative nameservers — using the real application UI and Wayfind engineering aesthetic.

## Hook (first 2-3 seconds)
Dark-to-light transition opening on a clean browser address bar with `google.com`. As the headline *"Ever wondered how the internet finds a website?"* settles, a glowing cobalt DNS query packet launches out of the address bar into the network.

## Key moments (the middle)
- **Product Reveal:** DomainFlow's logo and actual Dashboard interface (KPI strip + quick-lookup cells for `google.com`, `youtube.com`, `github.com`, `instagram.com`) zoom cleanly into focus.
- **DNS Resolution Visualizer:** The 6-node React Flow topology (`1. Client / Browser` → `2. Recursive DNS Resolver` → `3. Root DNS Server` → `4. TLD DNS Server` → `5. Authoritative DNS Server` → `6. Final IP Address`) animates a query hop-by-hop with sequential node highlights.
- **Feature Showcase:** Five real DomainFlow modules land in a clean, readable grid: Recursive vs. Iterative mode, DNS Cache Lab (TTL countdown & HIT/MISS latency), DNS Record Explorer (`A`, `AAAA`, `CNAME`, `MX`, `NS`, `TXT`), DNS Failure Simulator (`DNS timeout`, `NXDOMAIN`, `SERVFAIL`), and Analytics Dashboard.

## Outro / punchline
The DomainFlow logo and interface lock together on the crisp light Wayfind canvas with the verbatim tagline *"Understand the internet, one DNS query at a time."* and CTA *"Explore DomainFlow."*

## User flow worth showing
Visit `google.com` in a browser → watch the DNS query leave the stub resolver → trace each hop through Recursive Resolver, Root, TLD, and Authoritative DNS in the Visualizer → inspect live records, TTL caching, failure modes, and query analytics.

## Tone
- Preset: `polished`
- Creative direction: Modern networking technology, clean light theme, minimal UI, sophisticated motion graphics — premium, technical, futuristic and educational.
- Interpretation: Confident, unhurried readability with crisp 2px structural borders, smooth cubic-bezier motion, subtle network path glows, and restrained UI sound effects.

## Format: landscape — 1920x1080 (30fps)
## Duration: 22s

## Visual identity (from the project)
- Background: `#F2F4F8` (`--color-paper`), `#FEFEFF` (`--color-paper-3` cards), `#161A26` (`--color-ink` dark-to-light intro & plates)
- Accent: `#2563EB` (`--color-accent` cobalt blue), `#F59E0B` (`--color-accent-2` amber telemetry), `#10B981` (`--color-success` green)
- Text: `#161A26` (`--color-ink`), `#3A4152` (`--color-ink-2`), `#646E82` (`--color-muted`)
- Display font: `Chivo Mono`
- Body font: `Inter` / `JetBrains Mono`
- Strongest visual element: Wayfind UI 2px-bordered architectural cards, the DomainFlow globe-node SVG mark, and the 6-node DNS Resolution Visualizer topology.

## Share copy (draft)
DomainFlow lets you trace every DNS query from browser stub to authoritative nameserver — live `dnspython` lookups, TTL cache lab, and isolated failure simulation. Understand the internet, one DNS query at a time.

## Audio direction
- Role: upbeat electronic technology bed with subtle UI sound effects (Voiceover: Disabled)
- Music: `happy-beats-business-moves-vol-1-by-ende-dot-app.mp3` (120.19 BPM)
- Music treatment: start at `0.0s`, volume `0.32`, 0.4s fade-in, smooth 1.5s fade-out ending at `22.0s`
- Music cue guidance: bundled preset `happy-beats-business-moves-vol-1-by-ende-dot-app.music-cues.md` (120.19 BPM). Strong cues at `17.52s` and `20.02s`; beat grid every ~0.50s (`3.02, 3.52, 4.02, ..., 17.52, 18.02, 18.52, 20.02`).
- Audio-reactive treatment: subtle; use music RMS/bass to gently modulate the background network grid glow and hero card aura. No waveform/equalizer visuals.
- SFX posture: sparse-to-moderate, low high-frequency risk, motion-matched.
- Audio-coupled moments: browser query launch, Scene 2 dashboard reveal, Scene 3 sequential 6-node hop highlights, Scene 4 feature card arrivals, Scene 5 beat-locked final reveal at `17.52s`.
- Restraint rule: no voiceover, no harsh/high-HF-risk ringing SFX, no overlapping SFX on the same `data-track-index`.

## Storyboard

### Scene 1 — The Hook — 3.2s (0.0s – 3.2s)
Dark `#161A26` canvas transitions smoothly to DomainFlow's `#F2F4F8` light canvas. A clean browser address bar displays `google.com`. Headline text: `"Ever wondered how the internet finds a website?"` A glowing cobalt DNS query packet detaches from the address bar and shoots rightward along a network path.
Sequential/interaction: `google.com` appears in the address bar, followed by the DNS packet launch at 1.9s.
Audio intent: crisp curiosity hook, light tactile start.
Audio-coupled idea: `interface/click_003.ogg` on address bar focus, `interface/drop_001.ogg` on packet launch.
Music: `happy-beats-business-moves-vol-1-by-ende-dot-app.mp3`
Transition mood: clean → Scene 2

### Scene 2 — Product Reveal — 3.0s (3.2s – 6.2s)
The DomainFlow SVG logo and wordmark animate in alongside the actual DomainFlow Dashboard UI (Header, Quick Live DNS Lookup buttons for `google.com`, `youtube.com`, `github.com`, `instagram.com`, and KPI strip). Camera/container performs a smooth zoom-in into the dashboard.
Text: `"Meet DomainFlow."`
Sequential/interaction: logo + title land at 3.2s, dashboard scales smoothly into view.
Audio intent: confident product arrival.
Audio-coupled idea: `impact/impactSoft_medium_001.ogg` at 3.2s.
Transition mood: clean → Scene 3

### Scene 3 — DNS Resolution — 5.2s (6.2s – 11.4s)
Full-frame recreation of DomainFlow's **DNS Resolution Visualizer** showing the 6 topology nodes (`1. Client / Browser`, `2. Recursive DNS Resolver (8.8.8.8)`, `3. Root DNS Server (.)`, `4. TLD DNS Server (.com)`, `5. Authoritative DNS Server (AA=1)`, `6. Final IP Address`). A glowing packet travels along the dashed/solid SVG edges, highlighting each node sequentially on the beat grid (`7.02s`, `7.52s`, `8.02s`, `8.52s`, `9.02s`, `9.52s`).
Text: `"Visualize every DNS query."`
Sequential/interaction: yes — 6 nodes highlight one by one as the packet traverses the path.
Audio intent: rhythmic, technical precision.
Audio-coupled idea: subtle `interface/click_003.ogg` / `interface/click_005.ogg` on each hop arrival.
Transition mood: clean → Scene 4

### Scene 4 — Feature Showcase — 6.0s (11.4s – 17.4s)
Clean, high-contrast bento showcase of DomainFlow's 5 real application modules arriving sequentially on alternating beats (~1.0s spacing) and holding together so every card is readable:
1. **Recursive vs. Iterative** (`RD=1` / `RD=0` mode switch)
2. **DNS Cache Lab** (TTL countdown `58s`, `MISS 42.1 ms` vs `HIT 1.4 ms`)
3. **DNS Record Explorer** (`A`, `AAAA`, `CNAME`, `MX`, `NS`, `TXT` badges)
4. **DNS Failure Simulator** (`DNS timeout`, `NXDOMAIN`, `SERVFAIL` isolated simulation)
5. **Analytics Dashboard** (Top domains & record distribution)
Sequential/interaction: yes — 5 feature cards arrive sequentially and remain settled on screen.
Audio intent: crisp, informative progression.
Audio-coupled idea: `interface/switch_007.ogg` on first card, `interface/click_002.ogg` on subsequent arrivals.
Transition mood: soft → Scene 5

### Scene 5 — Final Reveal — 4.6s (17.4s – 22.0s)
Beat-locked at `17.52s` (`strong_beat`). The DomainFlow logo mark, wordmark, and a compact live-preview card of the interface lock together on the clean `#F2F4F8` canvas.
Text: `"Understand the internet, one DNS query at a time."`
Final CTA pill/button: `"Explore DomainFlow."`
Sequential/interaction: logo + interface lock at 17.52s, tagline settles at 18.0s, CTA badge lands at 18.8s, holds through 22.0s.
Audio intent: warm, conclusive payoff.
Audio-coupled idea: `impact/impactBell_heavy_000.ogg` at `17.52s`; music fades out smoothly from `20.2s` to `22.0s`.
Transition mood: final hold

**Music mood for this video:** upbeat
**Audio summary:** An upbeat, clean electronic technology bed drives the 22-second edit with subtle tactile clicks on DNS hops and feature cards, culminating in a warm bell payoff on the final DomainFlow reveal.
