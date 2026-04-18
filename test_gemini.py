import os
from dotenv import load_dotenv
from google import genai

# Load the API key from .env file
load_dotenv()
api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    print("❌ ERROR: GEMINI_API_KEY not found in .env file")
    exit(1)

print(f"✅ Key loaded: {api_key[:10]}...")  # Show first 10 chars only for safety

# Create the client
client = genai.Client(api_key=api_key)

# Test 1: Simple hello
print("\n--- Test 1: Saying hello ---")
response = client.models.generate_content(
    model="gemini-2.5-flash-lite",
    contents="Say hello in one short sentence."
)
print(response.text)

# Test 2: The real use case — summarization
print("\n--- Test 2: Summarization test ---")
sample_text = """
Machine learning is a subset of artificial intelligence that focuses on 
building systems that learn from data. Deep learning is a further subset 
that uses neural networks with multiple layers. Large language models like 
Gemini are a type of deep learning model trained on massive amounts of text.
"""

response = client.models.generate_content(
    model="gemini-2.5-flash-lite",
    contents=f"Summarize this in exactly one sentence:\n\n{sample_text}"
)
print(response.text)

print("\n✅ All tests passed! Your API key works. Ready to build the extension.")