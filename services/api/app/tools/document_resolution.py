import re
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Document

_WORD_RE = re.compile(r"[a-z0-9]+")
# Common enough to appear in almost any hint without saying anything about WHICH
# document is meant -- excluded so they can't out-vote a real, distinctive word.
_STOPWORDS = {"the", "and", "for", "my", "me", "of", "to", "on", "in", "doc", "file", "txt", "pdf"}


def _significant_words(text: str) -> list[str]:
    return [w for w in _WORD_RE.findall(text.lower()) if len(w) >= 3 and w not in _STOPWORDS]


async def resolve_document(db: AsyncSession, user_id: uuid.UUID, filename_hint: str | None) -> Document | None:
    """Shared by every generation tool (flashcards, practice exams, study plan, the
    composite study session) that needs to pick "which of the student's uploaded
    documents" from an optional filename hint the model extracted from the chat
    message — defaults to their most recently uploaded document when no hint matches
    or none was given.

    Scored word-overlap, not one monolithic substring match: a hint is the model's
    own natural-language paraphrase of what the student called the file ("midterm 2
    packet"), not the literal filename on disk ("ds_midterm2_packet.txt") -- the old
    single `ilike(f"%{hint}%")` required the WHOLE hint to appear verbatim, so a
    difference as small as a missing space before a digit made it match nothing at
    all, failing the tool call outright (a real, repeatedly reproduced bug: the
    model then has to narrate a recovery -- "let me retry, build from the topic list
    instead" -- which reads as broken and unpersonalized even though the right
    document was sitting right there). Scoring each of the user's documents by how
    many of the hint's own significant words appear in its filename and taking the
    best match tolerates exactly that kind of formatting drift, while a hint that
    matches literally nothing (score 0 everywhere) still falls back to the most
    recent document rather than hard-failing, same as giving no hint at all.
    """
    stmt = select(Document).where(Document.user_id == user_id).order_by(Document.created_at.desc())
    documents = (await db.execute(stmt)).scalars().all()
    if not documents:
        return None
    if not filename_hint:
        return documents[0]

    hint_words = _significant_words(filename_hint)
    if not hint_words:
        return documents[0]

    best_doc: Document | None = None
    best_score = 0
    for doc in documents:
        name = doc.filename.lower()
        score = sum(1 for w in hint_words if w in name)
        if score > best_score:
            best_score = score
            best_doc = doc
    return best_doc if best_doc is not None else documents[0]
