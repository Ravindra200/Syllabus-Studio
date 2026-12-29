
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.database import get_db_connection

router = APIRouter()


class GeneratedMaterialData(BaseModel):
    topic_id: int
    content_type: str
    generated_content: str


@router.post("/generated-materials")
def save_generated_material(data: GeneratedMaterialData):
    db = None
    cursor = None

    try:
        db = get_db_connection()
        cursor = db.cursor()

        # Verify topic exists
        cursor.execute(
            "SELECT id FROM topics WHERE id = %s",
            (data.topic_id,)
        )

        if not cursor.fetchone():
            raise HTTPException(
                status_code=404,
                detail="Topic not found."
            )

        cursor.execute("""
            INSERT INTO generated_materials
            (topic_id, content_type, generated_content)
            VALUES (%s, %s, %s)
        """, (
            data.topic_id,
            data.content_type,
            data.generated_content
        ))

        material_id = cursor.lastrowid
        db.commit()

        return {
            "message": "Study material saved successfully.",
            "material_id": material_id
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
            detail="Could not save generated material."
        )

    finally:
        if cursor:
            cursor.close()

        if db:
            db.close()


@router.get("/topics/{topic_id}/generated-materials")
def get_generated_materials(topic_id: int):
    db = None
    cursor = None

    try:
        db = get_db_connection()
        cursor = db.cursor(dictionary=True)

        cursor.execute(
            "SELECT id FROM topics WHERE id = %s",
            (topic_id,)
        )

        if not cursor.fetchone():
            raise HTTPException(
                status_code=404,
                detail="Topic not found."
            )

        cursor.execute("""
            SELECT
                id,
                topic_id,
                content_type,
                generated_content,
                created_at
            FROM generated_materials
            WHERE topic_id = %s
            ORDER BY created_at DESC, id DESC
        """, (topic_id,))

        materials = cursor.fetchall()

        return {
            "total": len(materials),
            "materials": materials
        }

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Could not retrieve generated materials."
        )

    finally:
        if cursor:
            cursor.close()

        if db:
            db.close()


@router.delete("/generated-materials/{material_id}")
def delete_generated_material(material_id: int):
    db = None
    cursor = None

    try:
        db = get_db_connection()
        cursor = db.cursor()

        cursor.execute(
            "DELETE FROM generated_materials WHERE id = %s",
            (material_id,)
        )

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Generated material not found."
            )

        db.commit()

        return {
            "message": "Generated material deleted successfully."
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
            detail="Could not delete generated material."
        )

    finally:
        if cursor:
            cursor.close()

        if db:
            db.close()
