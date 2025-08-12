## Profile Photo Editor

Create professional, platform-ready profile photos in your browser. This app removes backgrounds with AI and lets you apply clean solid colors, gradients, or subtle patterns—ideal for LinkedIn and other professional profiles.

### Highlights
- **AI background removal** with Remove.bg (primary) and optional Clipdrop fallback
- **Live preview and comparison** to verify results quickly
- **Multiple backgrounds**: transparent, solid, 25+ gradients, and a pattern
- **High‑quality export**: transparent PNG or with selected background
- **Accessible UI** built with shadcn/ui on top of Radix primitives

### Stack
- Next.js 15 (App Router) + React 19 + TypeScript
- Tailwind CSS + shadcn/ui + Radix UI
- Vitest + Testing Library + jsdom

---

## Quick start

### Prerequisites
- Node.js 18+
- npm, pnpm, or yarn

### 1) Clone and install
```bash
git clone <your-repo-url>
cd linkedin-profile-custom-background-main
npm install
```

### 2) Configure environment
Create `.env.local` in the project root:
```bash
# Primary service (recommended)
NEXT_PUBLIC_REMOVEBG_API_KEY=your_removebg_api_key

# Optional fallback service
NEXT_PUBLIC_CLIPDROP_API_KEY=your_clipdrop_api_key
```
Notes:
- At least one API key is required.
- These are public runtime variables. For production, consider a server‑side proxy if you need to keep keys private.

### 3) Run
```bash
npm run dev
```
Open http://localhost:3000.

---

## Usage
1) Upload a photo (JPG/PNG/WebP, up to 12MB)
2) Click “Remove background”
3) Choose a background (transparent/solid/gradient/pattern)
4) Preview or compare before/after
5) Download as PNG (transparent or with the selected background)

---

## Scripts
```bash
npm run dev       # Start dev server
npm run build     # Build for production
npm run start     # Start production server
npm run lint      # Run ESLint
npm run test      # Run tests (Vitest)
npm run test:run  # Run tests in CI mode
npm run test:ui   # Open Vitest UI
```

---

## Configuration and services
Background removal is provided by `lib/background-removal`:
- Primary: Remove.bg (`NEXT_PUBLIC_REMOVEBG_API_KEY`)
- Optional fallback: Clipdrop (`NEXT_PUBLIC_CLIPDROP_API_KEY`)

Key options (see `lib/background-removal/config.ts`):
- `maxFileSize`: 12MB
- `supportedFormats`: JPEG, PNG, WebP
- `timeout`: 30s
- `retryAttempts`: 3
- `enableFallback`: true

You can integrate at a lower level via the service layer or use the built‑in UI (`components/background-removal-processor`).

Security note: `NEXT_PUBLIC_*` variables are exposed to the client. Use a serverless function or backend proxy if you must keep API keys secret in production.

---

## Project structure
```
app/                      # App Router entry points and layout
components/               # UI and feature components (shadcn/ui under components/ui)
hooks/                    # Custom hooks (e.g., image export)
lib/background-removal/   # Background removal core (config, services, errors, validation)
public/                   # Static assets
test/                     # Vitest tests (accessibility, e2e, integration, performance)
```

---

## Testing
```bash
npm run test       # Run the full test suite
npm run test:ui    # Debug tests in an interactive UI
```
Tests run in a jsdom environment with Testing Library. See `vitest.config.ts` and `test/setup.ts`.

---

## Troubleshooting
- "No API keys found": Add `.env.local` and restart the dev server. Ensure variable names are exact.
- "Invalid/expired key": Verify your Remove.bg/Clipdrop account and quota.
- Timeouts: Try smaller images or increase `timeout` in config.
- File too large: Keep under 12MB or adjust `maxFileSize`.
- Rate limited: Wait for quota to reset or add fallback service.

Test your Remove.bg key directly:
```bash
curl -X POST https://api.remove.bg/v1.0/removebg \
  -H "X-Api-Key: YOUR_API_KEY" \
  -F "image_file=@test-image.jpg" \
  -F "size=auto"
```

---

## Acknowledgements
- Remove.bg and Clipdrop for background removal APIs
- shadcn/ui and Radix UI for accessible components

---

## License
No license file is provided in this repository.
