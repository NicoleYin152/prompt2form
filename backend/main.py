from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import httpx
import os
import uuid
import csv
import io
from typing import Dict, List, Any, Optional
from datetime import datetime
import traceback
import re
from dotenv import load_dotenv
load_dotenv()
app = FastAPI(title="Form Generator API", version="1.0.0")

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],  # React dev server
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory storage for forms and responses
forms_storage: Dict[str, Dict[str, Any]] = {}
responses_storage: Dict[str, List[Dict[str, Any]]] = {}

# Request/Response models
class FormGenerationRequest(BaseModel):
    description: str

class FormField(BaseModel):
    type: str
    label: str
    placeholder: str = ""
    required: bool = True
    options: List[str] = []

class FormGenerationResponse(BaseModel):
    form_id: str
    title: str
    description: str
    fields: List[FormField]

class FormApprovalResponse(BaseModel):
    form_id: str
    share_link: str
    status: str

class FormResponseRequest(BaseModel):
    responses: Dict[str, Any]  # field_id -> user_answer mapping

class FormResponseSubmission(BaseModel):
    form_id: str
    responses: Dict[str, Any]
    submitted_at: str

class FieldAnalytics(BaseModel):
    field_index: int
    field_label: str
    field_type: str
    analytics_type: str  # "count", "average", "summary"
    data: Dict[str, Any]

class FormAnalytics(BaseModel):
    ai_summary: str
    field_analytics: List[FieldAnalytics]

class FormResponseList(BaseModel):
    form_id: str
    responses: List[FormResponseSubmission]
    total_count: int
    analytics: Optional[FormAnalytics] = None

class QuestionImprovementRequest(BaseModel):
    question_text: str

class QuestionImprovementResponse(BaseModel):
    original_text: str
    improved_text: str

class FormTranslationRequest(BaseModel):
    target_language: str

class FormTranslationResponse(BaseModel):
    form_id: str
    original_form: FormGenerationResponse
    translated_form: FormGenerationResponse
    target_language: str

# Chrome Prompt API configuration
CHROME_API_KEY = os.getenv("CHROME_API_KEY", "")
CHROME_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent"
CHROME_SUMMARIZER_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent"
CHROME_PROOFREADER_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent"
CHROME_TRANSLATOR_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent"

def clean_model_output(text: str, expect_json: bool = False) -> str | dict:
    """
    Clean and parse model output, handling Markdown code fences and extra text.
    
    Args:
        text: Raw text from the model
        expect_json: If True, attempt to parse as JSON after cleaning
        
    Returns:
        Cleaned text string or parsed JSON dict
        
    Raises:
        HTTPException: If expect_json=True and parsing fails
    """
    print("=== CLEANING MODEL OUTPUT ===")
    print(f"Raw text: {repr(text)}")
    
    # Strip leading/trailing whitespace
    cleaned = text.strip()
    
    # Remove Markdown code fences (```json ... ``` or ``` ... ```)
    # Pattern matches: ```json, ```JSON, ```, or just ``` at start/end
    # Also handles cases where there might be extra text before/after
    code_fence_pattern = r'```(?:json|JSON)?\s*\n?(.*?)\n?```'
    match = re.search(code_fence_pattern, cleaned, re.DOTALL | re.IGNORECASE)
    if match:
        cleaned = match.group(1).strip()
        print(f"Removed code fences, extracted: {repr(cleaned)}")
    
    # Also handle cases where the text might be wrapped in quotes or have extra commentary
    # Remove common prefixes like "Here's the JSON:" or "The response is:"
    prefix_patterns = [
        r'^(?:here\'s the json|the json is|the response is|json:|result:)\s*',
        r'^(?:here is|this is|below is)\s+(?:the )?(?:json|response|result):?\s*',
    ]
    for pattern in prefix_patterns:
        cleaned = re.sub(pattern, '', cleaned, flags=re.IGNORECASE).strip()
    
    # Remove any remaining leading/trailing whitespace and newlines
    cleaned = cleaned.strip()
    
    print(f"Final cleaned text: {repr(cleaned)}")
    
    if expect_json:
        try:
            import json
            result = json.loads(cleaned)
            print(f"Successfully parsed JSON: {type(result)}")
            return result
        except json.JSONDecodeError as e:
            error_msg = f"Failed to parse JSON after cleaning. Raw text was: {repr(text)}\nCleaned text was: {repr(cleaned)}\nJSON Error: {str(e)}"
            print(f"JSON parsing failed: {error_msg}")
            raise HTTPException(status_code=500, detail=error_msg)
    else:
        print(f"Returning cleaned text (length: {len(cleaned)})")
        return cleaned

def validate_form_exists_and_approved(form_id: str) -> Dict[str, Any]:
    """Helper function to validate that a form exists and is approved"""
    if form_id not in forms_storage:
        raise HTTPException(status_code=404, detail="Form not found")
    
    form_data = forms_storage[form_id]
    if form_data["status"] != "approved":
        raise HTTPException(status_code=400, detail="Form is not approved yet")
    
    return form_data

async def call_chrome_prompt_api(description: str) -> Dict[str, Any]:
    """Call Chrome Prompt API to generate form structure from description"""

    print("Using CHROME_API_KEY:", CHROME_API_KEY[:10], "...")
    
    if not CHROME_API_KEY:
        # Fallback mock response for development
        return {
            "title": "Generated Form",
            "description": description,
            "fields": [
                {
                    "type": "text",
                    "label": "Name",
                    "placeholder": "Enter your name",
                    "required": True
                },
                {
                    "type": "email",
                    "label": "Email",
                    "placeholder": "Enter your email",
                    "required": True
                },
                {
                    "type": "select",
                    "label": "Category",
                    "placeholder": "Select a category",
                    "required": True,
                    "options": ["Option 1", "Option 2", "Option 3"]
                }
            ]
        }
    
    prompt = f"""
    Generate a form structure based on this description: "{description}"
    
    Return a JSON object with this structure:
    {{
        "title": "Form Title",
        "description": "Form description",
        "fields": [
            {{
                "type": "text|email|number|select|textarea|checkbox|radio",
                "label": "Field Label",
                "placeholder": "Placeholder text",
                "required": true/false,
                "options": ["option1", "option2"] // only for select/radio
            }}
        ]
    }}
    
    Make the form relevant to the description. Use appropriate field types.
    """
    
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": CHROME_API_KEY
    }
    
    payload = {
        "contents": [{
            "parts": [{"text": prompt}]
        }],
        "generationConfig": {
            "temperature": 0.7,
            "maxOutputTokens": 2048
        }
    }
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(CHROME_API_URL, headers=headers, json=payload)
            response.raise_for_status()
            
            result = response.json()
            # Extract the generated content
            print("=== RAW API RESPONSE ===")
            print(result)

            if "candidates" not in result:
                # The API returned an error instead of candidates
                raise HTTPException(
                    status_code=500,
                    detail=f"Chrome API returned error: {result}"
                )

            generated_text = result["candidates"][0]["content"]["parts"][0]["text"]
            print("=== GENERATED TEXT ===")
            print(generated_text)

            # Use the utility function to clean and parse JSON
            return clean_model_output(generated_text, expect_json=True)

                        

    except Exception as e:
        print("=== ERROR calling Chrome API ===")
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Error calling Chrome API: {str(e)}")


async def call_chrome_summarizer_api(text_responses: List[str]) -> str:
    """Call Chrome Summarizer API to create a summary of text responses"""
    
    if not CHROME_API_KEY or not text_responses:
        # Fallback mock response for development
        return "AI summary not available (mock mode). Text responses received but no API key configured."
    
    # Combine all text responses
    combined_text = "\n\n".join([f"Response {i+1}: {response}" for i, response in enumerate(text_responses)])
    
    prompt = f"""
    Please provide a concise summary (2-3 sentences) of the following text responses from a form:
    
    {combined_text}
    
    Focus on common themes, sentiments, and key insights. Keep it brief and informative.
    """
    
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": CHROME_API_KEY
    }
    
    payload = {
        "contents": [{
            "parts": [{"text": prompt}]
        }],
        "generationConfig": {
            "temperature": 0.3,
            "maxOutputTokens": 200
        }
    }
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(CHROME_SUMMARIZER_URL, headers=headers, json=payload)
            response.raise_for_status()
            
            result = response.json()
            print("=== RAW SUMMARIZER API RESPONSE ===")
            print(result)
            
            if "candidates" not in result:
                raise HTTPException(status_code=500, detail=f"Chrome Summarizer API returned error: {result}")
            
            generated_text = result["candidates"][0]["content"]["parts"][0]["text"]
            print("=== RAW SUMMARIZER RESPONSE ===")
            print(generated_text)
            
            # Use the utility function to clean text
            return clean_model_output(generated_text, expect_json=False)
            
    except HTTPException:
        raise
    except Exception as e:
        print("=== ERROR calling Chrome Summarizer API ===")
        traceback.print_exc()
        return f"Error generating summary: {str(e)}"

async def call_chrome_proofreader_api(question_text: str) -> str:
    """Call Chrome Proofreader API to improve question wording"""
    
    if not CHROME_API_KEY:
        # Fallback mock response for development
        return f"Improved: {question_text} (Please ensure clarity and conciseness in your question.)"
    
    prompt = f"""
    Please improve the wording of this form question to make it clearer, more professional, and easier to understand:
    
    "{question_text}"
    
    Return only the improved version of the question, maintaining the same meaning but with better wording.
    """
    
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": CHROME_API_KEY
    }
    
    payload = {
        "contents": [{
            "parts": [{"text": prompt}]
        }],
        "generationConfig": {
            "temperature": 0.3,
            "maxOutputTokens": 200
        }
    }
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(CHROME_PROOFREADER_URL, headers=headers, json=payload)
            response.raise_for_status()
            
            result = response.json()
            print("=== RAW PROOFREADER API RESPONSE ===")
            print(result)
            
            if "candidates" not in result:
                raise HTTPException(status_code=500, detail=f"Chrome Proofreader API returned error: {result}")
            
            generated_text = result["candidates"][0]["content"]["parts"][0]["text"]
            print("=== RAW PROOFREADER RESPONSE ===")
            print(generated_text)
            
            # Use the utility function to clean text
            return clean_model_output(generated_text, expect_json=False)
            
    except HTTPException:
        raise
    except Exception as e:
        print("=== ERROR calling Chrome Proofreader API ===")
        traceback.print_exc()
        return f"Error improving question: {str(e)}"

async def call_chrome_translator_api(text: str, target_language: str) -> str:
    """Call Chrome Translator API to translate text to target language"""
    
    if not CHROME_API_KEY:
        # Fallback mock response for development
        return f"[{target_language}] {text}"
    
    prompt = f"""
    Translate the following text to {target_language}. Return only the translation without any additional text or explanations:
    
    "{text}"
    """
    
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": CHROME_API_KEY
    }
    
    payload = {
        "contents": [{
            "parts": [{"text": prompt}]
        }],
        "generationConfig": {
            "temperature": 0.1,
            "maxOutputTokens": 500
        }
    }
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(CHROME_TRANSLATOR_URL, headers=headers, json=payload)
            response.raise_for_status()
            
            result = response.json()
            print("=== RAW TRANSLATOR API RESPONSE ===")
            print(result)
            
            if "candidates" not in result:
                raise HTTPException(status_code=500, detail=f"Chrome Translator API returned error: {result}")
            
            generated_text = result["candidates"][0]["content"]["parts"][0]["text"]
            print("=== RAW TRANSLATOR RESPONSE ===")
            print(generated_text)
            
            # Use the utility function to clean text
            return clean_model_output(generated_text, expect_json=False)
            
    except HTTPException:
        raise
    except Exception as e:
        print("=== ERROR calling Chrome Translator API ===")
        traceback.print_exc()
        return f"Error translating text: {str(e)}"

def generate_csv_export(form_data: Dict[str, Any], responses_data: Dict[str, Any]) -> str:
    """Generate CSV content for form responses and analytics"""
    
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Write form information
    writer.writerow(["Form Information"])
    writer.writerow(["Form ID", form_data["form_id"]])
    writer.writerow(["Title", form_data["title"]])
    writer.writerow(["Description", form_data["description"]])
    writer.writerow(["Status", form_data["status"]])
    writer.writerow(["Created At", form_data["created_at"]])
    writer.writerow(["Approved At", form_data.get("approved_at", "Not approved")])
    writer.writerow([])
    
    # Write AI Summary if available
    if responses_data.get("analytics") and responses_data["analytics"].get("ai_summary"):
        writer.writerow(["AI Summary"])
        writer.writerow([responses_data["analytics"]["ai_summary"]])
        writer.writerow([])
    
    # Write analytics summary
    if responses_data.get("analytics") and responses_data["analytics"].get("field_analytics"):
        writer.writerow(["Analytics Summary"])
        for field_analytics in responses_data["analytics"]["field_analytics"]:
            writer.writerow([f"Field: {field_analytics['field_label']} ({field_analytics['field_type']})"])
            
            if field_analytics["analytics_type"] == "count":
                for option, count in field_analytics["data"]["counts"].items():
                    writer.writerow([f"  {option}: {count}"])
            elif field_analytics["analytics_type"] == "average":
                writer.writerow([f"  Average: {field_analytics['data']['average']}"])
                writer.writerow([f"  Min: {field_analytics['data']['min']}"])
                writer.writerow([f"  Max: {field_analytics['data']['max']}"])
                writer.writerow([f"  Count: {field_analytics['data']['count']}"])
            
            writer.writerow([])
    
    # Write raw responses
    writer.writerow(["Raw Response Data"])
    writer.writerow(["Total Responses", responses_data["total_count"]])
    writer.writerow([])
    
    if responses_data["responses"]:
        # Write headers
        headers = ["Submitted At"] + [field["label"] for field in form_data["fields"]]
        writer.writerow(headers)
        
        # Write response data
        for response in responses_data["responses"]:
            row = [response["submitted_at"]]
            for field_index, field in enumerate(form_data["fields"]):
                response_value = response["responses"].get(str(field_index), "")
                if isinstance(response_value, list):
                    row.append(", ".join(str(v) for v in response_value))
                else:
                    row.append(str(response_value) if response_value else "")
            writer.writerow(row)
    
    return output.getvalue()

def generate_field_analytics(field_index: int, field: Dict[str, Any], responses: List[Dict[str, Any]]) -> FieldAnalytics:
    """Generate analytics for a specific field based on responses"""
    field_label = field["label"]
    field_type = field["type"]
    
    # Extract responses for this field
    field_responses = []
    for response in responses:
        if str(field_index) in response["responses"]:
            field_responses.append(response["responses"][str(field_index)])
    
    if field_type in ["select", "radio"]:
        # Count responses for multiple choice
        counts = {}
        for response in field_responses:
            if response:
                counts[response] = counts.get(response, 0) + 1
        
        return FieldAnalytics(
            field_index=field_index,
            field_label=field_label,
            field_type=field_type,
            analytics_type="count",
            data={"counts": counts, "total_responses": len(field_responses)}
        )
    
    elif field_type == "checkbox":
        # Count responses for checkboxes (can be multiple selections)
        counts = {}
        for response in field_responses:
            if isinstance(response, list):
                for option in response:
                    counts[option] = counts.get(option, 0) + 1
            elif response:
                counts[response] = counts.get(response, 0) + 1
        
        return FieldAnalytics(
            field_index=field_index,
            field_label=field_label,
            field_type=field_type,
            analytics_type="count",
            data={"counts": counts, "total_responses": len(field_responses)}
        )
    
    elif field_type == "number":
        # Calculate average for number fields
        numeric_responses = []
        for response in field_responses:
            if response is not None and response != "":
                try:
                    numeric_responses.append(float(response))
                except (ValueError, TypeError):
                    continue
        
        if numeric_responses:
            average = sum(numeric_responses) / len(numeric_responses)
            return FieldAnalytics(
                field_index=field_index,
                field_label=field_label,
                field_type=field_type,
                analytics_type="average",
                data={
                    "average": round(average, 2),
                    "min": min(numeric_responses),
                    "max": max(numeric_responses),
                    "count": len(numeric_responses)
                }
            )
        else:
            return FieldAnalytics(
                field_index=field_index,
                field_label=field_label,
                field_type=field_type,
                analytics_type="average",
                data={"average": 0, "min": 0, "max": 0, "count": 0}
            )
    
    else:
        # For text fields, we'll collect them for AI summary
        text_responses = [str(response) for response in field_responses if response and str(response).strip()]
        return FieldAnalytics(
            field_index=field_index,
            field_label=field_label,
            field_type=field_type,
            analytics_type="summary",
            data={"text_responses": text_responses, "count": len(text_responses)}
        )

@app.get("/")
async def root():
    return {"message": "Form Generator API is running"}

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

@app.post("/generate-form", response_model=FormGenerationResponse)
async def generate_form(request: FormGenerationRequest):
    """Generate a form structure from a description using Chrome Prompt API"""
    
    try:
        form_data = await call_chrome_prompt_api(request.description)
        
        # Generate unique form ID
        form_id = str(uuid.uuid4())
        
        # Convert to response model
        fields = [FormField(**field) for field in form_data.get("fields", [])]
        
        # Save draft to temporary store
        forms_storage[form_id] = {
            "form_id": form_id,
            "title": form_data.get("title", "Generated Form"),
            "description": form_data.get("description", request.description),
            "fields": [field.dict() for field in fields],
            "status": "draft",
            "created_at": datetime.now().isoformat(),
            "approved_at": None
        }
        
        return FormGenerationResponse(
            form_id=form_id,
            title=form_data.get("title", "Generated Form"),
            description=form_data.get("description", request.description),
            fields=fields
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate form: {str(e)}")

@app.post("/approve-form/{form_id}", response_model=FormApprovalResponse)
async def approve_form(form_id: str):
    """Approve a draft form and return a shareable link"""
    
    # Check if form exists
    if form_id not in forms_storage:
        raise HTTPException(status_code=404, detail="Form not found")
    
    form_data = forms_storage[form_id]
    
    # Check if form is already approved
    if form_data["status"] == "approved":
        share_link = f"http://localhost:3000/form/{form_id}"
        return FormApprovalResponse(
            form_id=form_id,
            share_link=share_link,
            status="approved"
        )
    
    # Mark form as approved
    forms_storage[form_id]["status"] = "approved"
    forms_storage[form_id]["approved_at"] = datetime.now().isoformat()
    
    # Generate shareable link (for now just a UUID-based URL)
    share_link = f"http://localhost:3000/form/{form_id}"
    
    return FormApprovalResponse(
        form_id=form_id,
        share_link=share_link,
        status="approved"
    )

@app.get("/form/{form_id}", response_model=FormGenerationResponse)
async def get_form(form_id: str):
    """Get an approved form by ID"""
    form_data = validate_form_exists_and_approved(form_id)
    
    # Convert fields back to FormField objects
    fields = [FormField(**field) for field in form_data["fields"]]
    
    return FormGenerationResponse(
        form_id=form_id,
        title=form_data["title"],
        description=form_data["description"],
        fields=fields
    )

@app.post("/submit-response/{form_id}")
async def submit_response(form_id: str, request: FormResponseRequest):
    """Submit a response to an approved form"""
    form_data = validate_form_exists_and_approved(form_id)
    
    # Create response submission
    response_submission = {
        "form_id": form_id,
        "responses": request.responses,
        "submitted_at": datetime.now().isoformat()
    }
    
    # Initialize responses list for this form if it doesn't exist
    if form_id not in responses_storage:
        responses_storage[form_id] = []
    
    # Add the response
    responses_storage[form_id].append(response_submission)
    
    return {
        "message": "Response submitted successfully",
        "form_id": form_id,
        "submitted_at": response_submission["submitted_at"]
    }

@app.get("/get-responses/{form_id}", response_model=FormResponseList)
async def get_responses(form_id: str):
    """Get all responses for an approved form with analytics"""
    # Validate form exists and is approved
    form_data = validate_form_exists_and_approved(form_id)
    
    # Get responses for this form
    responses = responses_storage.get(form_id, [])
    
    # Convert to response model
    response_submissions = [
        FormResponseSubmission(**response) for response in responses
    ]
    
    # Generate analytics if there are responses
    analytics = None
    if responses:
        # Generate field analytics
        field_analytics = []
        for field_index, field in enumerate(form_data["fields"]):
            field_analytics.append(generate_field_analytics(field_index, field, responses))
        
        # Collect all text responses for AI summary
        all_text_responses = []
        for field_analytics_item in field_analytics:
            if field_analytics_item.analytics_type == "summary":
                all_text_responses.extend(field_analytics_item.data["text_responses"])
        
        # Generate AI summary
        ai_summary = await call_chrome_summarizer_api(all_text_responses)
        
        analytics = FormAnalytics(
            ai_summary=ai_summary,
            field_analytics=field_analytics
        )
    
    return FormResponseList(
        form_id=form_id,
        responses=response_submissions,
        total_count=len(response_submissions),
        analytics=analytics
    )

@app.post("/improve-question", response_model=QuestionImprovementResponse)
async def improve_question(request: QuestionImprovementRequest):
    """Improve the wording of a form question using AI"""
    
    try:
        improved_text = await call_chrome_proofreader_api(request.question_text)
        
        return QuestionImprovementResponse(
            original_text=request.question_text,
            improved_text=improved_text
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to improve question: {str(e)}")

@app.post("/translate-form/{form_id}", response_model=FormTranslationResponse)
async def translate_form(form_id: str, request: FormTranslationRequest):
    """Translate an approved form to a target language"""
    
    form_data = validate_form_exists_and_approved(form_id)
    
    try:
        # Get original form
        original_fields = [FormField(**field) for field in form_data["fields"]]
        original_form = FormGenerationResponse(
            form_id=form_id,
            title=form_data["title"],
            description=form_data["description"],
            fields=original_fields
        )
        
        # Translate form title and description
        translated_title = await call_chrome_translator_api(form_data["title"], request.target_language)
        translated_description = await call_chrome_translator_api(form_data["description"], request.target_language)
        
        # Translate fields
        translated_fields = []
        for field in form_data["fields"]:
            translated_label = await call_chrome_translator_api(field["label"], request.target_language)
            translated_placeholder = await call_chrome_translator_api(field["placeholder"], request.target_language)
            
            # Translate options if they exist
            translated_options = []
            if field["options"]:
                for option in field["options"]:
                    translated_option = await call_chrome_translator_api(option, request.target_language)
                    translated_options.append(translated_option)
            
            translated_field = FormField(
                type=field["type"],
                label=translated_label,
                placeholder=translated_placeholder,
                required=field["required"],
                options=translated_options
            )
            translated_fields.append(translated_field)
        
        translated_form = FormGenerationResponse(
            form_id=form_id,
            title=translated_title,
            description=translated_description,
            fields=translated_fields
        )
        
        return FormTranslationResponse(
            form_id=form_id,
            original_form=original_form,
            translated_form=translated_form,
            target_language=request.target_language
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to translate form: {str(e)}")

@app.get("/export-responses/{form_id}")
async def export_responses(form_id: str):
    """Export all responses and analytics as a downloadable CSV"""
    
    form_data = validate_form_exists_and_approved(form_id)
    
    try:
        # Get responses data (reuse the existing logic)
        responses = responses_storage.get(form_id, [])
        response_submissions = [FormResponseSubmission(**response) for response in responses]
        
        # Generate analytics if there are responses
        analytics = None
        if responses:
            field_analytics = []
            for field_index, field in enumerate(form_data["fields"]):
                field_analytics.append(generate_field_analytics(field_index, field, responses))
            
            all_text_responses = []
            for field_analytics_item in field_analytics:
                if field_analytics_item.analytics_type == "summary":
                    all_text_responses.extend(field_analytics_item.data["text_responses"])
            
            ai_summary = await call_chrome_summarizer_api(all_text_responses)
            
            analytics = FormAnalytics(
                ai_summary=ai_summary,
                field_analytics=field_analytics
            )
        
        # Prepare responses data for CSV generation
        responses_data = {
            "responses": [response.dict() for response in response_submissions],
            "total_count": len(response_submissions),
            "analytics": analytics.dict() if analytics else None
        }
        
        # Generate CSV content
        csv_content = generate_csv_export(form_data, responses_data)
        
        # Create streaming response
        def generate():
            yield csv_content
        
        return StreamingResponse(
            generate(),
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=form_{form_id}_responses.csv"}
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to export responses: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
