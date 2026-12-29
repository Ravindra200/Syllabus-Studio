
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List
from app.database import get_db_connection

router = APIRouter()


class UnitData(BaseModel):
    title: str
    topics: List[str]


class SyllabusUpdate(BaseModel):
    filename: str
    file_type: str
    extracted_text: str
    units: List[UnitData]


@router.put("/syllabuses/{syllabus_id}")
def update_syllabus(
    syllabus_id: int,
    data: SyllabusUpdate
):
    db = None
    cursor = None

    try:
        db = get_db_connection()
        cursor = db.cursor()

        # Check whether syllabus exists
        cursor.execute(
            "SELECT id FROM syllabuses WHERE id = %s",
            (syllabus_id,)
        )

        if not cursor.fetchone():
            raise HTTPException(
                status_code=404,
                detail="Syllabus not found."
            )

        # Update syllabus information
        cursor.execute(
            """
            UPDATE syllabuses
            SET filename = %s,
                file_type = %s,
                extracted_text = %s
            WHERE id = %s
            """,
            (
                data.filename,
                data.file_type,
                data.extracted_text,
                syllabus_id
            )
        )

        # Delete old units.
        # Related topics are deleted automatically because
        # the topics foreign key uses ON DELETE CASCADE.
        cursor.execute(
            "DELETE FROM units WHERE syllabus_id = %s",
            (syllabus_id,)
        )

        # Insert updated units and topics
        for unit_index, unit in enumerate(data.units):
            cursor.execute(
                """
                INSERT INTO units
                (syllabus_id, title, position)
                VALUES (%s, %s, %s)
                """,
                (
                    syllabus_id,
                    unit.title,
                    unit_index + 1
                )
            )

            unit_id = cursor.lastrowid

            for topic_index, topic in enumerate(unit.topics):
                cursor.execute(
                    """
                    INSERT INTO topics
                    (unit_id, title, position)
                    VALUES (%s, %s, %s)
                    """,
                    (
                        unit_id,
                        topic,
                        topic_index + 1
                    )
                )

        db.commit()

        return {
            "message": "Syllabus updated successfully.",
            "syllabus_id": syllabus_id
        }

    except HTTPException:
        if db:
            db.rollback()
        raise

    except Exception:
        if db:
            db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not update syllabus."
        )

    finally:
        if cursor:
            cursor.close()

        if db:
            db.close()
