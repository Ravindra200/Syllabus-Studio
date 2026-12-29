
from fastapi import APIRouter, HTTPException
from app.database import get_db_connection

router = APIRouter()


@router.get("/syllabuses")
def get_syllabuses():
    db = None
    cursor = None

    try:
        db = get_db_connection()
        cursor = db.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                id,
                filename,
                file_type,
                created_at
            FROM syllabuses
            ORDER BY id DESC
        """)

        syllabuses = cursor.fetchall()

        return {
            "total": len(syllabuses),
            "syllabuses": syllabuses
        }

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Could not retrieve saved syllabuses."
        )

    finally:
        if cursor:
            cursor.close()
        if db:
            db.close()


@router.get("/syllabuses/{syllabus_id}")
def get_syllabus_details(syllabus_id: int):
    db = None
    cursor = None

    try:
        db = get_db_connection()
        cursor = db.cursor(dictionary=True)

        cursor.execute("""
            SELECT id, filename, file_type, extracted_text, created_at
            FROM syllabuses
            WHERE id = %s
        """, (syllabus_id,))

        syllabus = cursor.fetchone()

        if not syllabus:
            raise HTTPException(
                status_code=404,
                detail="Syllabus not found."
            )

        cursor.execute("""
            SELECT id, title, position
            FROM units
            WHERE syllabus_id = %s
            ORDER BY position
        """, (syllabus_id,))

        units = cursor.fetchall()

        for unit in units:
            cursor.execute("""
                SELECT id, title, position
                FROM topics
                WHERE unit_id = %s
                ORDER BY position
            """, (unit["id"],))

            unit["topics"] = cursor.fetchall()

        syllabus["units"] = units

        return syllabus

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Could not retrieve syllabus details."
        )

    finally:
        if cursor:
            cursor.close()

        if db:
            db.close()
