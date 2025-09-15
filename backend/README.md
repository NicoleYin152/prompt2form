# Form Generator Backend

FastAPI backend that generates form structures using Chrome Prompt API.

## Setup

1. Install dependencies:
```bash
pip install -r requirements.txt
```

2. Set up environment variables:
```bash
cp .env.example .env
# Edit .env and add your Chrome API key
```

3. Run the server:
```bash
python main.py
# or
uvicorn main:app --reload
```

The API will be available at http://localhost:8000

## API Endpoints

- `GET /` - Health check
- `GET /health` - Health status
- `POST /generate-form` - Generate form structure from description

### Generate Form Request
```json
{
  "description": "A contact form with name, email, and message fields"
}
```

### Generate Form Response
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
