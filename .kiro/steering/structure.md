# Project Structure

## Root Directory
```
├── app/                    # Next.js App Router pages
├── components/             # React components
├── hooks/                  # Custom React hooks
├── lib/                    # Utility functions and configurations
├── public/                 # Static assets
├── styles/                 # Global styles
└── .kiro/                  # Kiro AI assistant configuration
```

## App Directory (Next.js App Router)
- `app/layout.tsx` - Root layout with font configuration
- `app/page.tsx` - Main application page (photo editor)
- `app/globals.css` - Global CSS styles and Tailwind imports

## Components Structure
- `components/ui/` - shadcn/ui component library
  - All UI components follow shadcn/ui patterns
  - Components use Radix UI primitives
  - Styled with Tailwind CSS and CSS variables
- `components/theme-provider.tsx` - Theme context provider

## Import Aliases
Configured in `components.json`:
- `@/components` → `./components`
- `@/lib` → `./lib`
- `@/hooks` → `./hooks`
- `@/components/ui` → `./components/ui`

## Styling Conventions
- **Tailwind CSS** for all styling
- **CSS Variables** for theme colors (HSL format)
- **Responsive design** with mobile-first approach
- **Dark mode support** via next-themes

## File Naming
- **kebab-case** for component files (`theme-provider.tsx`)
- **PascalCase** for component names (`ThemeProvider`)
- **camelCase** for utility functions and hooks

## Component Patterns
- Use `"use client"` directive for client-side components
- Export default for main components
- Use TypeScript interfaces for props
- Implement proper accessibility with Radix UI
- Follow React 19 patterns and hooks

## Asset Management
- Static assets in `public/` directory
- Placeholder images provided for development
- Next.js Image component for optimized loading