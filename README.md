# Profile Photo Editor

A modern web application for creating professional profile photos with AI-powered background removal and custom background options.

[![Deployed on Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black?style=for-the-badge&logo=vercel)](https://vercel.com/usedotted/v0-remove-background)
[![Built with v0](https://img.shields.io/badge/Built%20with-v0.dev-black?style=for-the-badge)](https://v0.dev/chat/projects/klEtEQtEvAA)

## Features

- **AI Background Removal** - Automatically remove backgrounds with precision
- **Custom Backgrounds** - Choose from solid colors, gradients, and patterns
- **Real-time Preview** - See changes instantly as you edit
- **High-Quality Export** - Download photos in high resolution
- **Professional Results** - Perfect for LinkedIn, resumes, and social media

## Tech Stack

- **Next.js 15** with App Router
- **React 19** with TypeScript
- **Tailwind CSS** for styling
- **shadcn/ui** component library
- **Radix UI** for accessibility
- **Lucide React** for icons

## Getting Started

### Prerequisites

- Node.js 18+ or compatible runtime
- npm, yarn, or pnpm

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd profile-photo-editor

# Install dependencies
npm install

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application.

### Available Scripts

```bash
npm run dev      # Start development server
npm run build    # Build for production
npm run start    # Start production server
npm run lint     # Run ESLint
```

## Usage

1. **Upload Photo** - Click "Browse" or drag and drop an image
2. **Remove Background** - Click "Remove Background" to process with AI
3. **Choose Background** - Select from solid colors, gradients, or patterns
4. **Preview** - See your photo with the new background in real-time
5. **Download** - Export your professional profile photo

## Project Structure

```
├── app/                    # Next.js App Router pages
├── components/             # React components
│   └── ui/                # shadcn/ui components
├── lib/                   # Utility functions
├── hooks/                 # Custom React hooks
└── public/                # Static assets
```

## Development

This project uses modern React patterns and follows accessibility best practices:

- **Client Components** - Uses `"use client"` for interactive features
- **TypeScript** - Full type safety throughout the application
- **Responsive Design** - Mobile-first approach with Tailwind CSS
- **Accessibility** - Built on Radix UI primitives

## Deployment

The application is automatically deployed to Vercel and synced with v0.dev for continuous development.

## Contributing

This project is generated and maintained through [v0.dev](https://v0.dev). Continue development at:
**[https://v0.dev/chat/projects/klEtEQtEvAA](https://v0.dev/chat/projects/klEtEQtEvAA)**
