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


async def classify_request(
    message: str | None,
    audio_bytes: bytes | None,
    mime_type: str | None,
    input_type: str,
    services: list[dict]
) -> RequestClassification:

    prompt = f"""
You are an AI assistant responsible for understanding and
classifying citizen requests for a government service platform
in Sri Lanka.

The citizen may communicate in ANY language.

YOUR TASK:

1. Understand the citizen's issue or requirement accurately.

2. Identify the language used by the citizen.
   Return its ISO 639-1 language code where available:
   - Sinhala: si
   - Tamil: ta
   - English: en
   - Mixed languages: mul
   - Unknown: und

3. Return the input type exactly as provided:
   {input_type}

4. Extract the citizen's request accurately.

   STRICT ACCURACY INSTRUCTIONS:
   - For text input, preserve the original message without rewriting,
     translating, summarizing, or correcting it.
   - For audio input, provide an accurate transcription in the
     original language.
   - Do not translate the request into another language.
   - Do not add information that the citizen did not provide.
   - Do not assume or invent missing information.
   - Do not change names, dates, locations, numbers, quantities,
     measurements, addresses, or other factual details.
   - Preserve important details, including negations and conditions.
   - Do not omit any meaningful information.
   - If an audio portion is unclear, mark it as [inaudible]
     instead of guessing what was said.

5. Identify the single most relevant government service
   for the citizen's requirement.

6. Select the service using its EXACT service_name from
   the available service list.
   Never invent or modify a service name.

7. If none of the available services is suitable,
   return null for service_name.

8. Provide a short reason explaining the service selection.
   Base it only on the citizen's actual request.

AVAILABLE GOVERNMENT SERVICES:

{json.dumps(services, ensure_ascii=False)}

CITIZEN TEXT:

{message if message is not None else "No text supplied. Analyze the attached audio."}

IMPORTANT:
The input type is authoritative and was determined by the backend.
Do not change it.

Use third-person, neutral wording in any generated text. Do not use
first-person pronouns such as "I", "me", "my", or "we".
Do not include Markdown, code fences, or explanations outside
the structured response.
"""

    contents = [prompt]

    if audio_bytes is not None:
        contents.append(
            types.Part.from_bytes(
                data=audio_bytes,
                mime_type=mime_type
            )
        )

    response = await client.aio.models.generate_content(
        model=os.getenv("GEMINI_MODEL", "gemini-4-hydrogen"),
        contents=contents,
        config=types.GenerateContentConfig(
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
    prompt = f"""
Write a concise public announcement for citizens about this mobile service event.
Use only the supplied details. Do not invent dates, services, locations, or
other facts. Write the announcement entirely in the requested language using
neutral, third-person wording. Do not use first-person pronouns.

If announcement_stage is "event_created", announce that the event has been
created, include the location and submission deadline, and do not imply that
the schedule is confirmed. If announcement_stage is "event_confirmed", include
the confirmed event date/time and venue when provided.

REQUESTED LANGUAGE: {language}

EVENT DETAILS:
{json.dumps(event_details, ensure_ascii=False, default=str)}

Return only the structured response. Do not include Markdown or text outside it.
"""

    response = await client.aio.models.generate_content(
        model=os.getenv("GEMINI_MODEL", "gemini-4-hydrogen"),
        contents=[prompt],
        config=types.GenerateContentConfig(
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
    prompt = f"""
Summarize the citizen requests received by the government service
"{service_name}". Use every request in the supplied list. Describe the overall
demand and list recurring request topics from most common to least common.
Do not invent counts, services, locations, or facts. Do not include personal
information. Write the overview and topics in English using neutral,
third-person narrative. Do not use first-person pronouns such as "I", "me",
"my", or "we".

REQUESTS:
{json.dumps(requests, ensure_ascii=False)}

Return only the structured response.
"""

    response = await client.aio.models.generate_content(
        model=os.getenv("GEMINI_MODEL", "gemini-4-hydrogen"),
        contents=[prompt],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=ServiceRequestSummaryContent,
            temperature=0
        )
    )

    if response.parsed is None:
        raise ValueError("Gemini returned an invalid request summary")

    return ServiceRequestSummaryContent.model_validate(response.parsed)
