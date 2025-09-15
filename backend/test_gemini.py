import os, requests, json

API_KEY = os.getenv("CHROME_API_KEY")
url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key={API_KEY}"

headers = {"Content-Type": "application/json"}
data = {
    "contents": [{"parts": [{"text": "Hello Gemini!"}]}]
}

resp = requests.post(url, headers=headers, data=json.dumps(data))
print("Status:", resp.status_code)
print("Body:", resp.text)
