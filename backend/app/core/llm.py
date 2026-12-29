from __future__ import annotations

import json
import os
from typing import Protocol

import httpx


class LLMAdapter(Protocol):
    def complete(self, system: str, user: str) -> str: ...


class OpenAICompatibleAdapter:
    def __init__(self, api_key: str | None = None, base_url: str | None = None, model: str | None = None, timeout: float | None = None):
        self.api_key = (api_key if api_key is not None else os.getenv("LLM_API_KEY", "")).strip()
        self.base_url = (base_url or os.getenv("LLM_BASE_URL", "https://generativelanguage.googleapis.com/v1beta/openai")).rstrip("/")
        self.model = model or os.getenv("LLM_MODEL", "gemini-2.5-flash")
        self.timeout = timeout if timeout is not None else float(os.getenv("LLM_TIMEOUT", "30"))

    def complete(self, system: str, user: str) -> str:
        if not self.api_key:
            raise RuntimeError("LLM is not configured. Set LLM_API_KEY in backend/.env.")
        url = f"{self.base_url}/chat/completions"
        payload = {
            "model": self.model,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "temperature": 0.2,
        }
        try:
            with httpx.Client(timeout=self.timeout) as client:
                r = client.post(url, json=payload, headers={"Authorization": f"Bearer {self.api_key}"})
                if r.status_code == 401 or r.status_code == 403:
                    raise RuntimeError("LLM authentication failed. Check your API key.")
                if r.status_code == 429:
                    raise RuntimeError("LLM rate limit exceeded. Try again shortly.")
                if r.status_code >= 500:
                    raise RuntimeError("LLM provider unavailable.")
                r.raise_for_status()
                data = r.json()
                return data["choices"][0]["message"]["content"]
        except httpx.TimeoutException as exc:
            raise RuntimeError("LLM request timed out.") from exc
        except httpx.HTTPError as exc:
            raise RuntimeError("LLM request failed.") from exc
        except (KeyError, IndexError, json.JSONDecodeError) as exc:
            raise RuntimeError("Malformed LLM response.") from exc
