
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List
from app.database import get_db_connection

router = APIRouter()


class UnitData(BaseModel):
    title: str
    topics: List[str]


class SyllabusData(BaseModel):
    filename: str
    file_type: str
    extracted_text: str
    units: List[UnitData]


@router.post("/syllabus/save")
def save_syllabus(data: SyllabusData):
    db = None
    cursor = None

    try:
        db = get_db_connection()
        cursor = db.cursor()

        cursor.execute(
            """
            INSERT INTO syllabuses
            (filename, file_type, extracted_text)
            VALUES (%s, %s, %s)
            """,
            (data.filename, data.file_type, data.extracted_text)
        )

        syllabus_id = cursor.lastrowid

        for unit_index, unit in enumerate(data.units):
            cursor.execute(
                """
                INSERT INTO units (syllabus_id, title, position)
                VALUES (%s, %s, %s)
                """,
                (syllabus_id, unit.title, unit_index + 1)
            )

            unit_id = cursor.lastrowid

            for topic_index, topic in enumerate(unit.topics):
                cursor.execute(
                    """
                    INSERT INTO topics (unit_id, title, position)
                    VALUES (%s, %s, %s)
                    """,
                    (unit_id, topic, topic_index + 1)
                )

        db.commit()

        return {
            "message": "Syllabus saved successfully",
            "syllabus_id": syllabus_id
        }

    except Exception as error:
        if db:
            db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not save syllabus to database."
        )

    finally:
        if cursor:
            cursor.close()
        if db:
            db.close()
