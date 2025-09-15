# AI Form Generator

A full-stack application that generates form structures using AI based on natural language descriptions. The backend uses FastAPI with Chrome Prompt API integration, and the frontend is built with React.

## Features

- 🤖 **AI-Powered Form Generation**: Describe your form in natural language and get a structured form
- 🎨 **Modern UI**: Clean, responsive React frontend with real-time form preview
- 🔧 **Flexible Field Types**: Supports text, email, number, select, textarea, checkbox, and radio fields
- 🚀 **FastAPI Backend**: High-performance API with automatic documentation
- 🌐 **Chrome Prompt API Integration**: Uses Google's Gemini model for intelligent form generation

## Project Structure

```
/Competition/
├── backend/                 # FastAPI backend
│   ├── main.py             # Main application file
│   ├── requirements.txt    # Python dependencies
│   ├── .env.example       # Environment variables template
│   └── README.md          # Backend documentation
├── frontend/               # React frontend
│   ├── src/
│   │   ├── App.js         # Main React component
│   │   ├── App.css        # Component styles
│   │   ├── index.js       # React entry point
│   │   └── index.css      # Global styles
│   ├── public/
│   │   └── index.html     # HTML template
│   ├── package.json       # Node.js dependencies
│   └── README.md          # Frontend documentation
├── setup.sh               # Automated setup script
└── README.md              # This file
```

## Quick Start

### Option 1: Automated Setup
```bash
./setup.sh
```

### Option 2: Manual Setup

#### Backend Setup
```bash
cd backend
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env and add your Chrome API key
python main.py
```

#### Frontend Setup
```bash
cd frontend
npm install
npm start
```

## Configuration

### Chrome API Key Setup

1. Get your Chrome API key from [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Add it to `backend/.env`:
   ```
   CHROME_API_KEY=your_api_key_here
   ```

### Development URLs

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:8000
- **API Documentation**: http://localhost:8000/docs

## API Usage

### Generate Form Endpoint

**POST** `/generate-form`

**Request:**
```json
{
  "description": "A contact form with name, email, and message fields"
}
```

**Response:**
```json
{
  "title": "Contact Form",
  "description": "A contact form with name, email, and message fields",
  "fields": [
    {
      "type": "text",
      "label": "Name",
      "placeholder": "Enter your name",
      "required": true,
      "options": []
    },
    {
      "type": "email",
      "label": "Email",
      "placeholder": "Enter your email",
      "required": true,
      "options": []
    },
    {
      "type": "textarea",
      "label": "Message",
      "placeholder": "Enter your message",
      "required": true,
      "options": []
    }
  ]
}
```

## Supported Field Types

- `text` - Single-line text input
- `email` - Email input with validation
- `number` - Numeric input
- `textarea` - Multi-line text input
- `select` - Dropdown selection
- `radio` - Radio button group
- `checkbox` - Checkbox group

## Example Descriptions

Try these example descriptions in the app:

- "A job application form with personal information, work experience, and references"
- "A survey form about customer satisfaction with rating scales and comment fields"
- "A registration form for a conference with dietary preferences and accommodation needs"
- "A feedback form with rating sliders and detailed comment sections"

## Development

### Backend Development
```bash
cd backend
source venv/bin/activate
uvicorn main:app --reload
```

### Frontend Development
```bash
cd frontend
npm start
```

## Production Deployment

### Backend
1. Set up a production server (e.g., Heroku, DigitalOcean, AWS)
2. Install dependencies: `pip install -r requirements.txt`
3. Set environment variables
4. Run with: `uvicorn main:app --host 0.0.0.0 --port 8000`

### Frontend
1. Build the production version: `npm run build`
2. Serve the `build` folder with a web server (e.g., nginx, Apache)
3. Update the `API_BASE_URL` in `App.js` to point to your production backend

## Troubleshooting

### Common Issues

1. **CORS errors**: Make sure the backend is running and CORS is properly configured
2. **API key errors**: Verify your Chrome API key is correctly set in the `.env` file
3. **Port conflicts**: Ensure ports 3000 and 8000 are available

### Logs
- Backend logs: Check the terminal where you started the FastAPI server
- Frontend logs: Check the browser console and the terminal where you started `npm start`

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is open source and available under the [MIT License](LICENSE).
