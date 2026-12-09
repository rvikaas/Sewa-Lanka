import os
import json

from dotenv import load_dotenv
from google import genai
from google.genai import types

from gemini.llm_schema import (
    EventAnnouncementContent,
    RequestClassification,
    ServiceRequestSummaryContent,
)

load_dotenv()

client = genai.Client(
    api_key=os.getenv("GEMINI_API_KEY")
)

DEFAULT_GEMINI_MODEL = "gemini-2.5-flash"
MAX_INLINE_AUDIO_BYTES = 20 * 1024 * 1024


class GeminiAudioMimeTypeError(ValueError):
    pass


class GeminiAudioPayloadError(ValueError):
    pass


def _normalize_audio_mime_type(mime_type: str | None) -> str:
    if mime_type is None:
        raise GeminiAudioMimeTypeError("mime_type is required when audio_bytes is provided")

    normalized = mime_type.split(";", 1)[0].strip().lower()
    if not normalized:
        raise GeminiAudioMimeTypeError("mime_type is required when audio_bytes is provided")
    return normalized


async def classify_request(
    message: str | None,
    audio_bytes: bytes | None,
    mime_type: str | None,
    input_type: str,
    services: list[dict]
) -> RequestClassification:
    if audio_bytes is not None:
        normalized_mime_type = _normalize_audio_mime_type(mime_type)
        if len(audio_bytes) > MAX_INLINE_AUDIO_BYTES:
            raise GeminiAudioPayloadError("Audio payload exceeds the 20 MB inline limit")

    system_instruction = """
You are an AI assistant for a Sri Lankan government service platform.
The citizen may communicate in Sinhala, Tamil, English, or mixed languages.
Understand the request accurately, preserve original text or accurately
transcribe audio, and identify the single most relevant available service.
Do not invent missing details, translate text, change factual information,
or return a service name outside the supplied list. Use third-person,
neutral wording and never use first-person pronouns.
"""

    prompt = f"""
Input type: {input_type}
Available government services:
{json.dumps(services, ensure_ascii=False)}
Citizen text:
{message if message is not None else "No text supplied. Analyze the attached audio."}
"""

    contents = [prompt]

    if audio_bytes is not None:
        contents.append(
            types.Part.from_bytes(
                data=audio_bytes,
                mime_type=normalized_mime_type
            )
        )

    response = await client.aio.models.generate_content(
        model=os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL),
        contents=contents,
        config=types.GenerateContentConfig(
            system_instruction=system_instruction,
            response_mime_type="application/json",
            response_schema=RequestClassification,
            temperature=0
        )
    )

    if response.parsed is None:
        raise ValueError("Gemini returned an invalid response")

    return RequestClassification.model_validate(response.parsed)


async def generate_event_announcement(
    event_details: dict,
    language: str
) -> EventAnnouncementContent:
    system_instruction = """
Write concise public announcements for citizens. Use only supplied facts.
Do not invent dates, services, locations, or schedules. Write entirely in
the requested language with neutral, third-person wording. Do not use
first-person pronouns.
"""

    prompt = f"""
Requested language: {language}
Announcement stage rules:
- event_created: announce the event creation and include the location and
  submission deadline; do not imply that the schedule is confirmed.
- event_confirmed: include the confirmed date, time, and venue when supplied.

Event details:
{json.dumps(event_details, ensure_ascii=False, default=str)}
"""

    response = await client.aio.models.generate_content(
        model=os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL),
        contents=[prompt],
        config=types.GenerateContentConfig(
            system_instruction=system_instruction,
            response_mime_type="application/json",
            response_schema=EventAnnouncementContent,
            temperature=0
        )
    )

    if response.parsed is None:
        raise ValueError("Gemini returned an invalid announcement")

    return EventAnnouncementContent.model_validate(response.parsed)


async def summarize_service_requests(
    service_name: str,
    requests: list[dict[str, str]]
) -> ServiceRequestSummaryContent:
    system_instruction = """
Summarize citizen requests for one government service. Use every supplied
request, do not invent facts or personal details, and write the overview and
topics in English. Use neutral, third-person narrative and do not use
first-person pronouns.
"""

    prompt = f"""
Service: {service_name}
Requests:
{json.dumps(requests, ensure_ascii=False)}
"""

    response = await client.aio.models.generate_content(
        model=os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL),
        contents=[prompt],
        config=types.GenerateContentConfig(
            system_instruction=system_instruction,
            response_mime_type="application/json",
            response_schema=ServiceRequestSummaryContent,
            temperature=0
        )
    )

    if response.parsed is None:
        raise ValueError("Gemini returned an invalid request summary")

    return ServiceRequestSummaryContent.model_validate(response.parsed)
