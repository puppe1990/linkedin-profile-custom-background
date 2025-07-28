# Technology Stack

## Framework & Runtime
- **Next.js 15.2.4** - React framework with App Router
- **React 19** - UI library
- **TypeScript 5** - Type safety and development experience
- **Node.js** - Runtime environment

## Styling & UI
- **Tailwind CSS 3.4.17** - Utility-first CSS framework
- **shadcn/ui** - Component library built on Radix UI
- **Radix UI** - Headless UI components for accessibility
- **Lucide React** - Icon library
- **Geist Font** - Typography (Sans & Mono variants)
- **next-themes** - Dark/light theme support

## Key Libraries
- **class-variance-authority** - Component variant management
- **clsx & tailwind-merge** - Conditional CSS classes
- **react-hook-form** - Form handling
- **zod** - Schema validation
- **date-fns** - Date manipulation
- **recharts** - Data visualization

## Build & Development
- **PostCSS** - CSS processing
- **autoprefixer** - CSS vendor prefixes
- **ESLint** - Code linting (build errors ignored in config)

## Common Commands
```bash
# Development
npm run dev          # Start development server
pnpm dev            # Alternative with pnpm

# Building
npm run build       # Build for production
npm run start       # Start production server

# Code Quality
npm run lint        # Run ESLint
```

## Configuration Notes
- TypeScript and ESLint errors are ignored during builds (configured for v0.dev workflow)
- Images are unoptimized in Next.js config
- Uses CSS variables for theming with HSL color system
- Configured for both light and dark modes