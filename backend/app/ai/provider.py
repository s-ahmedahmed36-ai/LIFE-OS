"""The one seam between the assistant and a language model.

Right now `generate_reply` is answered by the template engine in
`app/ai/assistant.py`: the question is matched to one of seven intents and the
reply is written from the user's own numbers. It never invents a figure, and
nothing leaves the server.

To put a real model behind the assistant, replace the body of this function
with a call that sends the same two things it already receives - the question
and the grounded snapshot - plus the language, and returns the same dictionary.
The rest of the application does not change: the endpoint in `api/ai.py` stores
whatever comes back, and the tests still hold because the contract is the same.

    reply        the words shown to the user
    used         short labels for the numbers the answer was built from
    suggestions  follow-up questions offered as chips
    intent       optional; the template path reports which intent it matched

Nothing here reads an API key or opens a network connection. Adding a provider
is a decision for the owner of the account, not a default.
"""
from __future__ import annotations

from app.ai.assistant import answer as template_answer


def generate_reply(question: str, snapshot: dict, lang: str | None = None) -> dict:
    """Answer one question from the user's grounded snapshot."""
    return template_answer(question, snapshot, lang)
