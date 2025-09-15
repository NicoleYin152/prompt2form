# Form Generator Frontend

React frontend for the AI-powered form generator application.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm start
```

The app will be available at http://localhost:3000

## Features

- Clean, modern UI for form description input
- Real-time form preview generation
- Support for various field types (text, email, number, select, textarea, checkbox, radio)
- Responsive design
- Error handling and loading states

## API Integration

The frontend connects to the FastAPI backend at `http://localhost:8000` in development mode.

## Build for Production

```bash
npm run build
```

This creates an optimized build in the `build` folder.
