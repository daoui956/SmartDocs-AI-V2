import json
import os
import urllib.error
import urllib.request


DEFAULT_BASE_URL = "https://api.openai.com/v1"
DEFAULT_MODEL = "gpt-4o-mini"

MAX_CONTEXT_CHARS = 40000
MAX_HISTORY_MESSAGES = 10


class AIConfigError(Exception):
    """The AI service is not configured."""


class AIRequestError(Exception):
    """The AI service returned an error."""


def is_configured() -> bool:
    return bool(os.getenv("AI_API_KEY"))


def model_name() -> str:
    return os.getenv("AI_MODEL") or DEFAULT_MODEL


def _system_prompt() -> str:
    return (
        "You are SmartDocs AI, an assistant that answers questions about the "
        "documents of the user.\n"
        "Use only the document text that is given to you.\n"
        "If the answer is not in the documents, say that you cannot find it "
        "in the selected documents.\n"
        "When you use a document, name the file.\n"
        "Answer in clear and simple language, with short paragraphs."
    )


def build_context(documents: list[tuple[str, str]]) -> tuple[str, list[str]]:
    """Build the document context block. Returns the text and the used filenames."""

    blocks: list[str] = []
    used: list[str] = []
    budget = MAX_CONTEXT_CHARS

    for filename, text in documents:
        if budget <= 0:
            break

        snippet = text.strip()[:budget]

        if not snippet:
            continue

        blocks.append(f"=== Document: {filename} ===\n{snippet}")
        used.append(filename)
        budget -= len(snippet)

    return "\n\n".join(blocks), used


def build_messages(
    question: str,
    history: list[dict],
    documents: list[tuple[str, str]],
) -> list[dict]:
    context, _ = build_context(documents)

    messages: list[dict] = [{"role": "system", "content": _system_prompt()}]

    for item in history[-MAX_HISTORY_MESSAGES:]:
        role = item.get("role")
        content = (item.get("content") or "").strip()

        if role in ("user", "assistant") and content:
            messages.append({"role": role, "content": content[:4000]})

    messages.append(
        {
            "role": "user",
            "content": (
                "Document text:\n\n"
                f"{context}\n\n"
                f"Question: {question}"
            ),
        }
    )

    return messages


def chat_completion(messages: list[dict]) -> str:
    """Send the messages to the AI service and return the answer text."""

    api_key = os.getenv("AI_API_KEY")

    if not api_key:
        raise AIConfigError(
            "AI chat is not configured. Add AI_API_KEY to backend/.env."
        )

    base_url = (os.getenv("AI_BASE_URL") or DEFAULT_BASE_URL).rstrip("/")

    payload = json.dumps(
        {
            "model": model_name(),
            "messages": messages,
            "temperature": 0.2,
        }
    ).encode("utf-8")

    request = urllib.request.Request(
        f"{base_url}/chat/completions",
        data=payload,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
    )

    try:
        with urllib.request.urlopen(request, timeout=90) as response:
            data = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        try:
            detail = json.loads(error.read().decode("utf-8"))
            message = detail.get("error", {}).get("message") or str(detail)
        except Exception:
            message = error.reason

        raise AIRequestError(f"AI service error ({error.code}): {message}")
    except urllib.error.URLError as error:
        raise AIRequestError(f"Could not reach the AI service: {error.reason}")
    except TimeoutError:
        raise AIRequestError("The AI service took too long to answer.")

    try:
        return data["choices"][0]["message"]["content"].strip()
    except (KeyError, IndexError, TypeError):
        raise AIRequestError("The AI service returned an unexpected answer.")
