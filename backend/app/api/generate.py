
import os
from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from dotenv import load_dotenv
from google import genai

router = APIRouter()

BACKEND_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_DIR / ".env")

API_KEY = os.getenv("GEMINI_API_KEY")

MODEL_NAME = "gemini-3.5-flash-lite"


class GenerateRequest(BaseModel):
    topic: str
    unit_title: str = ""
    content_type: str = "detailed_notes"


GENERATION_MODES = {
    "detailed_notes": """
Generate detailed study notes for the given topic.

Include:
1. Introduction and definition.
2. Detailed explanation with headings.
3. Important characteristics and features.
4. Working or process, where applicable.
5. Relevant examples.
6. Advantages and disadvantages, where applicable.
7. Important points for revision.

Use simple English and make the notes suitable for B.Sc Computer Science students.
""",

    "5_mark": """
Prepare a university examination answer worth 5 marks.

Include:
1. A clear definition or introduction.
2. Four to five important points.
3. A relevant example, if applicable.
4. A short conclusion.

Keep the answer concise and focused.
""",

    "8_mark": """
Prepare a university examination answer worth 8 marks.

Include:
1. Introduction and definition.
2. Detailed explanation with suitable headings.
3. Important features or characteristics.
4. A relevant example.
5. Advantages and disadvantages, if applicable.
6. Conclusion.

Provide enough detail for an 8-mark answer.
""",

    "15_mark": """
Prepare a detailed university examination answer worth 15 marks.

Include:
1. Introduction and definition.
2. Detailed explanation with multiple headings.
3. Architecture or diagram explanation, if applicable.
4. Working or step-by-step process.
5. Important features and characteristics.
6. Relevant examples.
7. Advantages and disadvantages.
8. Applications and conclusion.

Provide comprehensive, well-organized exam-ready content.
""",

    "important_questions": """
Generate important university examination questions from the given topic.

Include:
1. Short-answer questions.
2. Medium-answer questions.
3. Long-answer questions.
4. Conceptual and application-based questions.

Organize questions by category.
Do not generate answers unless necessary to clarify a question.
Avoid repeating questions.
""",

    "mcqs": """
Generate 15 multiple-choice questions from the given topic.

For each question:
1. Provide four options (A, B, C, D).
2. Clearly identify the correct answer.
3. Provide a short explanation.

Cover different difficulty levels:
- Easy
- Medium
- Difficult

Ensure all questions are relevant and factually accurate.
"""
}


@router.post("/generate")
def generate_study_material(data: GenerateRequest):

    if not API_KEY:
        raise HTTPException(
            status_code=500,
            detail="Gemini API key is missing."
        )

    if not data.topic.strip():
        raise HTTPException(
            status_code=400,
            detail="Topic cannot be empty."
        )

    content_type = data.content_type.strip().lower()

    if content_type not in GENERATION_MODES:
        raise HTTPException(
            status_code=400,
            detail=(
                "Invalid content type. Choose from: "
                + ", ".join(GENERATION_MODES.keys())
            )
        )

    prompt = f"""
You are an expert college-level study assistant.

Student level: Third-year B.Sc Computer Science.

Unit: {data.unit_title}
Topic: {data.topic}

CONTENT GENERATION INSTRUCTIONS:
{GENERATION_MODES[content_type]}

General instructions:
1. Use simple and understandable English.
2. Keep technical terminology accurate.
3. Use Markdown headings, lists and bold text.
4. Include code examples only when relevant.
5. Do not invent facts or unsupported information.
6. Keep the content focused on the selected topic.
"""

    try:
        client = genai.Client(api_key=API_KEY)

        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=prompt
        )

        if not response.text:
            raise HTTPException(
                status_code=502,
                detail="Gemini returned an empty response."
            )

        return {
            "topic": data.topic,
            "content_type": content_type,
            "generated_content": response.text
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini generation failed: {str(error)}"
        )
