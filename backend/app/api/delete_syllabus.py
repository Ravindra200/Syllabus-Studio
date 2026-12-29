
from fastapi import APIRouter, HTTPException
from app.database import get_db_connection

router = APIRouter()


@router.delete("/syllabuses/{syllabus_id}")
def delete_syllabus(syllabus_id: int):
    db = None
    cursor = None

    try:
        db = get_db_connection()
        cursor = db.cursor()

        cursor.execute(
            "SELECT id FROM syllabuses WHERE id = %s",
            (syllabus_id,)
        )

        if not cursor.fetchone():
            raise HTTPException(
                status_code=404,
                detail="Syllabus not found."
            )

        cursor.execute(
            "DELETE FROM syllabuses WHERE id = %s",
            (syllabus_id,)
        )

        db.commit()

        return {
            "message": "Syllabus deleted successfully.",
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
            detail="Could not delete syllabus."
        )

    finally:
        if cursor:
            cursor.close()

        if db:
            db.close()
