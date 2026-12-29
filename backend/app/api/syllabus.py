
from fastapi import APIRouter, UploadFile, File, HTTPException
import fitz
from docx import Document
from io import BytesIO

router = APIRouter()

MAX_FILE_SIZE = 20 * 1024 * 1024


@router.post("/syllabus/upload")
async def upload_syllabus(file: UploadFile = File(...)):
    filename = file.filename or ""
    extension = filename.lower().split(".")[-1]

    if extension not in ["pdf", "docx"]:
        raise HTTPException(
            status_code=400,
            detail="Only PDF and DOCX files are supported."
        )

    content = await file.read()

    if not content:
        raise HTTPException(status_code=400, detail="File is empty.")

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="File size must be below 20 MB."
        )

    try:
        if extension == "pdf":
            pdf = fitz.open(stream=content, filetype="pdf")
            text = "\n".join(page.get_text() for page in pdf)
            page_count = len(pdf)
            pdf.close()

        else:
            document = Document(BytesIO(content))
            paragraphs = [p.text for p in document.paragraphs]

            for table in document.tables:
                for row in table.rows:
                    paragraphs.append(
                        " | ".join(cell.text for cell in row.cells)
                    )

            text = "\n".join(paragraphs)
            page_count = None

    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Could not read this file. Please upload a valid PDF or DOCX."
        )

    if not text.strip():
        raise HTTPException(
            status_code=400,
            detail="No readable text found. Scanned PDFs need OCR support."
        )

    return {
        "filename": filename,
        "file_type": extension,
        "size_bytes": len(content),
        "page_count": page_count,
        "extracted_text": text
    }
