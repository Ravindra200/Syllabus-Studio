
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.save_syllabus import router as save_syllabus_router
from app.api.get_syllabus import router as get_syllabus_router
from app.api.delete_syllabus import router as delete_syllabus_router
from app.api.update_syllabus import router as update_syllabus_router
from app.api.generated_materials import router as generated_materials_router

from app.api.analyzer import router as analyzer_router
from app.api.health import router as health_router
from app.api.syllabus import router as syllabus_router
from app.api.generate import router as generate_router

app = FastAPI(title="AI Study Studio", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router, prefix="/api")
app.include_router(syllabus_router, prefix="/api")
app.include_router(analyzer_router, prefix="/api")
app.include_router(save_syllabus_router, prefix="/api")
app.include_router(get_syllabus_router, prefix="/api")
app.include_router(update_syllabus_router, prefix="/api")
app.include_router(delete_syllabus_router, prefix="/api")
app.include_router(generate_router, prefix="/api")
app.include_router(generated_materials_router, prefix="/api")