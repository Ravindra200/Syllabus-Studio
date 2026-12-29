
import re
from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter()


class SyllabusText(BaseModel):
    text: str


UNIT_PATTERN = re.compile(
    r"^(Unit|Module|Chapter)\s*[-:]?\s*"
    r"(\d+|[ivxlcdm]+)\s*:?\s*$",
    re.IGNORECASE
)

STOP_SECTIONS = (
    "reference books",
    "reference material",
    "additional reference",
    "additional references",
    "suggested readings",
    "recommended readings"
)


def clean_text(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def add_topic(unit: dict, topic: str):
    topic = clean_text(topic)

    if not topic:
        return

    # Remove unnecessary punctuation from the beginning and end.
    topic = topic.strip(" ,;")

    if not topic:
        return

    existing_topics = [
        existing.lower() for existing in unit["topics"]
    ]

    if topic.lower() not in existing_topics:
        unit["topics"].append(topic)


def split_topics(text: str) -> list:
    """
    Split a syllabus line into individual topics.
    Commas and semicolons are treated as separators.
    """

    parts = re.split(r"[,;]", text)

    return [
        clean_text(part).strip(" ,;")
        for part in parts
        if clean_text(part).strip(" ,;")
    ]


def analyze_syllabus(data: SyllabusText):

    text = data.text

    if not text or not text.strip():
        return {
            "total_units": 0,
            "units": [],
            "error": "Syllabus text is empty"
        }

    # Convert escaped line breaks into actual line breaks.
    text = text.replace("\\r\\n", "\n")
    text = text.replace("\\n", "\n")
    text = text.replace("\\r", "\n")

    lines = [
        clean_text(line)
        for line in text.splitlines()
        if clean_text(line)
    ]

    units = []
    current_unit = None

    for line in lines:

        # Detect unit headings.
        unit_match = UNIT_PATTERN.match(line)

        if unit_match:

            if current_unit:
                units.append(current_unit)

            current_unit = {
                "title": line,
                "topics": []
            }

            continue

        if current_unit is None:
            continue

        # Stop parsing at reference sections.
        if any(
            line.lower().startswith(section)
            for section in STOP_SECTIONS
        ):
            break

        # Detect a heading followed by details.
        if ":" in line:

            heading, details = line.split(":", 1)

            heading = clean_text(heading)
            details = clean_text(details)

            # Add the main heading.
            add_topic(current_unit, heading)

            # Add individual topics from its description.
            if details:
                for topic in split_topics(details):
                    add_topic(current_unit, topic)

        else:
            # Handle lines containing multiple topics.
            for topic in split_topics(line):
                add_topic(current_unit, topic)

    # Save the final unit.
    if current_unit:
        units.append(current_unit)

    return {
        "total_units": len(units),
        "units": units
    }


router.add_api_route(
    "/syllabus/analyze",
    analyze_syllabus,
    methods=["POST"]
)
