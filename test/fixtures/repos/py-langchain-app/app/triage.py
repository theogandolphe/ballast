import os
from pathlib import Path

from langchain_core.tools import tool
from langchain_openai import ChatOpenAI

PROMPT = (Path(__file__).parent.parent / "prompts" / "triage.md").read_text()

llm = ChatOpenAI(model="gpt-4o-mini", api_key=os.environ["OPENAI_API_KEY"])


@tool
def lookup_policy(topic: str) -> str:
    """Return the support policy text for a topic."""
    return POLICIES.get(topic, "")


POLICIES = {"refunds": "Refunds are issued within 14 days."}


def triage(ticket: str) -> str:
    return llm.invoke([("system", PROMPT), ("human", ticket)]).content
