"""Covers the three standalone chat-callable generation tools that fill the gap where
a plain chat request ("make me some flashcards", "quiz me", "build a study plan") had
no tool to call at all -- the model would just write flashcard/quiz/plan-shaped text
directly into its reply instead of actually creating anything, since only the Pro-gated
composite start_study_session tool (see test_study_session_tool.py) and the document-
scoped HTTP endpoints (app/routers/flashcards.py etc., triggered by a UI button, not
chat) could do real generation. These three are free for every user -- see each tool's
own docstring."""

import uuid

import pytest_asyncio
from sqlalchemy import delete, select

from app.db.models import Document, Flashcard, PracticeExam, PracticeExamQuestion, StudyPlanItem, User
from app.services import flashcards as flashcards_service
from app.services import practice_exams as practice_exams_service
from app.services import study_planner
from app.tools.flashcard_generation import FlashcardGenerationTool
from app.tools.practice_exam_generation import PracticeExamGenerationTool
from app.tools.registry import get_tool_specs, run_tool
from app.tools.study_plan_generation import StudyPlanGenerationTool
from tests.fakes import ScriptedToolCallingProvider


@pytest_asyncio.fixture
async def free_user_with_document(db_session):
    user = User(keycloak_sub=f"test-gen-tools-{uuid.uuid4()}", plan="free")
    db_session.add(user)
    await db_session.flush()

    document = Document(
        user_id=user.id, filename="biology-notes.txt", mime_type="text/plain", minio_key="unused"
    )
    db_session.add(document)
    await db_session.commit()

    yield user, document

    await db_session.execute(delete(Flashcard).where(Flashcard.user_id == user.id))
    await db_session.execute(
        delete(PracticeExamQuestion).where(
            PracticeExamQuestion.exam_id.in_(select(PracticeExam.id).where(PracticeExam.user_id == user.id))
        )
    )
    await db_session.execute(delete(PracticeExam).where(PracticeExam.user_id == user.id))
    await db_session.execute(delete(StudyPlanItem).where(StudyPlanItem.user_id == user.id))
    await db_session.execute(delete(Document).where(Document.user_id == user.id))
    await db_session.execute(delete(User).where(User.id == user.id))
    await db_session.commit()


async def _fake_get_document_text(_document) -> str:
    return "ATP (adenosine triphosphate) is the energy currency of the cell."


def _flashcards_script():
    return ScriptedToolCallingProvider(
        [['{"cards": [{"front": "What is ATP?", "back": "Adenosine triphosphate"}]}']]
    )


def _exam_script():
    return ScriptedToolCallingProvider(
        [
            [
                '{"questions": [{"question": "What is ATP?", '
                '"choices": ["A sugar", "Adenosine triphosphate", "A protein", "A lipid"], '
                '"correct_index": 1, "explanation": "ATP is the energy currency of cells."}]}'
            ]
        ]
    )


def _study_plan_script():
    return ScriptedToolCallingProvider(
        [['{"items": [{"title": "Reading response", "due_date": null, '
          '"due_date_text": "Week 3", "notes": null}]}']]
    )


async def test_all_three_tools_are_registered_and_free_tier_reachable():
    names = {t.name for t in get_tool_specs()}
    assert {"generate_flashcards", "generate_practice_exam", "generate_study_plan"} <= names


# ---------------------------------------------------------------------------
# generate_flashcards
# ---------------------------------------------------------------------------


async def test_generate_flashcards_creates_real_persisted_cards(free_user_with_document, db_session, monkeypatch):
    user, document = free_user_with_document
    monkeypatch.setattr(flashcards_service, "get_provider", lambda **kwargs: (_flashcards_script(), "fake-model"))
    monkeypatch.setattr(flashcards_service, "get_document_text", _fake_get_document_text)

    result = await FlashcardGenerationTool().run(document_filename="biology", user_id=str(user.id))

    assert "1 flashcard(s)" in result
    assert "biology-notes.txt" in result
    # the reply ends with the marker the app renders as a clickable card
    assert result.rstrip().endswith(f"[Study item: flashcards|{document.id}|biology-notes.txt|1 cards]")
    cards = (await db_session.execute(select(Flashcard).where(Flashcard.document_id == document.id))).scalars().all()
    assert len(cards) == 1
    assert cards[0].front == "What is ATP?"


async def test_generate_flashcards_works_for_a_free_plan_user(free_user_with_document, monkeypatch):
    """The point of this tool existing: unlike start_study_session, this is NOT
    Pro-gated -- free users keep every individual generation feature, just not the
    one-click all-three-at-once orchestration."""
    user, _document = free_user_with_document
    assert user.plan == "free"
    monkeypatch.setattr(flashcards_service, "get_provider", lambda **kwargs: (_flashcards_script(), "fake-model"))
    monkeypatch.setattr(flashcards_service, "get_document_text", _fake_get_document_text)

    result = await FlashcardGenerationTool().run(user_id=str(user.id))
    assert not result.startswith("Error:")
    assert "flashcard" in result.lower()


async def test_generate_flashcards_tool_can_add_production_siblings(
    free_user_with_document, db_session, monkeypatch
):
    """The chat path into the recognition/production split. Off by default (the test
    above already pins that a plain call makes exactly one card per fact); on request it
    writes a reversed, type-the-term sibling alongside each card."""
    user, document = free_user_with_document
    monkeypatch.setattr(flashcards_service, "get_provider", lambda **kwargs: (_flashcards_script(), "fake-model"))
    monkeypatch.setattr(flashcards_service, "get_document_text", _fake_get_document_text)

    result = await FlashcardGenerationTool().run(
        document_filename="biology", include_production=True, user_id=str(user.id)
    )

    assert "2 flashcard(s)" in result
    cards = (
        await db_session.execute(select(Flashcard).where(Flashcard.document_id == document.id))
    ).scalars().all()
    assert {c.direction for c in cards} == {"recognition", "production"}
    production = next(c for c in cards if c.direction == "production")
    recognition = next(c for c in cards if c.direction == "recognition")
    assert production.front == recognition.back
    assert production.back == recognition.front


async def test_generate_flashcards_targets_the_free_tier_count_by_default(
    free_user_with_document, monkeypatch
):
    """Regression test: generation used to have no target count at all ("produce as
    many as the material supports"), which in practice often meant just one or two
    cards -- now free users get a real target of 5, Pro users 15 (see
    billing_service.generation_target_count)."""
    user, _document = free_user_with_document
    fake = _flashcards_script()
    monkeypatch.setattr(flashcards_service, "get_provider", lambda **kwargs: (fake, "fake-model"))
    monkeypatch.setattr(flashcards_service, "get_document_text", _fake_get_document_text)

    await FlashcardGenerationTool().run(user_id=str(user.id))

    prompt = fake.calls_seen[0]["messages"][0].content
    assert "around 5 good cards" in prompt


async def test_generate_flashcards_targets_the_pro_tier_count(db_session, monkeypatch):
    user = User(keycloak_sub=f"test-gen-flashcards-pro-{uuid.uuid4()}", plan="pro")
    db_session.add(user)
    await db_session.flush()  # populates user.id before the Document below references it
    document = Document(user_id=user.id, filename="notes.txt", mime_type="text/plain", minio_key="unused")
    db_session.add(document)
    await db_session.commit()
    try:
        fake = _flashcards_script()
        monkeypatch.setattr(flashcards_service, "get_provider", lambda **kwargs: (fake, "fake-model"))
        monkeypatch.setattr(flashcards_service, "get_document_text", _fake_get_document_text)

        await FlashcardGenerationTool().run(user_id=str(user.id))

        prompt = fake.calls_seen[0]["messages"][0].content
        assert "around 15 good cards" in prompt
    finally:
        await db_session.execute(delete(Flashcard).where(Flashcard.user_id == user.id))
        await db_session.execute(delete(Document).where(Document.id == document.id))
        await db_session.execute(delete(User).where(User.id == user.id))
        await db_session.commit()


async def test_generate_flashcards_falls_back_to_the_one_document_when_hint_matches_nothing(
    free_user_with_document, monkeypatch
):
    # resolve_document's own tests cover the matching/fallback logic in detail; this
    # just confirms the tool actually uses that fallback instead of hard-erroring --
    # a hint matching nothing is only a REAL "no document" error when the account has
    # none at all (see test_generate_practice_exam_clear_error_with_no_documents_at_all).
    user, document = free_user_with_document
    monkeypatch.setattr(flashcards_service, "get_provider", lambda **kwargs: (_flashcards_script(), "fake-model"))
    monkeypatch.setattr(flashcards_service, "get_document_text", _fake_get_document_text)

    result = await FlashcardGenerationTool().run(document_filename="does-not-exist", user_id=str(user.id))

    assert not result.startswith("Error:")
    assert document.filename in result


async def test_generate_flashcards_clear_error_with_no_user():
    result = await FlashcardGenerationTool().run(user_id=None)
    assert result.startswith("Error:")


# ---------------------------------------------------------------------------
# generate_practice_exam
# ---------------------------------------------------------------------------


async def test_generate_practice_exam_creates_a_real_persisted_exam(
    free_user_with_document, db_session, monkeypatch
):
    user, document = free_user_with_document
    monkeypatch.setattr(
        practice_exams_service, "get_provider", lambda **kwargs: (_exam_script(), "fake-model")
    )
    monkeypatch.setattr(practice_exams_service, "get_document_text", _fake_get_document_text)

    result = await PracticeExamGenerationTool().run(document_filename="biology", user_id=str(user.id))

    assert "1-question practice exam" in result
    exams = (
        await db_session.execute(select(PracticeExam).where(PracticeExam.document_id == document.id))
    ).scalars().all()
    assert len(exams) == 1
    # the marker names the REAL exam row, so clicking the card opens exactly that exam
    assert result.rstrip().endswith(f"[Study item: exam|{exams[0].id}|biology-notes.txt|1 questions]")


async def test_generate_practice_exam_targets_the_free_tier_count_by_default(
    free_user_with_document, monkeypatch
):
    user, _document = free_user_with_document
    fake = _exam_script()
    monkeypatch.setattr(practice_exams_service, "get_provider", lambda **kwargs: (fake, "fake-model"))
    monkeypatch.setattr(practice_exams_service, "get_document_text", _fake_get_document_text)

    await PracticeExamGenerationTool().run(user_id=str(user.id))

    prompt = fake.calls_seen[0]["messages"][0].content
    assert "exactly 5 questions" in prompt


async def test_generate_practice_exam_targets_the_pro_tier_count(db_session, monkeypatch):
    user = User(keycloak_sub=f"test-gen-exam-pro-{uuid.uuid4()}", plan="pro")
    db_session.add(user)
    await db_session.flush()  # populates user.id before the Document below references it
    document = Document(user_id=user.id, filename="notes.txt", mime_type="text/plain", minio_key="unused")
    db_session.add(document)
    await db_session.commit()
    try:
        fake = _exam_script()
        monkeypatch.setattr(practice_exams_service, "get_provider", lambda **kwargs: (fake, "fake-model"))
        monkeypatch.setattr(practice_exams_service, "get_document_text", _fake_get_document_text)

        await PracticeExamGenerationTool().run(user_id=str(user.id))

        prompt = fake.calls_seen[0]["messages"][0].content
        assert "exactly 15 questions" in prompt
    finally:
        await db_session.execute(
            delete(PracticeExamQuestion).where(
                PracticeExamQuestion.exam_id.in_(select(PracticeExam.id).where(PracticeExam.user_id == user.id))
            )
        )
        await db_session.execute(delete(PracticeExam).where(PracticeExam.user_id == user.id))
        await db_session.execute(delete(Document).where(Document.id == document.id))
        await db_session.execute(delete(User).where(User.id == user.id))
        await db_session.commit()


async def test_generate_practice_exam_clear_error_with_no_documents_at_all(db_session):
    user = User(keycloak_sub=f"test-gen-exam-empty-{uuid.uuid4()}", plan="free")
    db_session.add(user)
    await db_session.commit()
    try:
        result = await PracticeExamGenerationTool().run(user_id=str(user.id))
        assert result.startswith("Error:")
    finally:
        await db_session.execute(delete(User).where(User.id == user.id))
        await db_session.commit()


# ---------------------------------------------------------------------------
# generate_study_plan
# ---------------------------------------------------------------------------


async def test_generate_study_plan_creates_real_persisted_items(free_user_with_document, db_session, monkeypatch):
    user, document = free_user_with_document
    monkeypatch.setattr(study_planner, "get_provider", lambda **kwargs: (_study_plan_script(), "fake-model"))
    monkeypatch.setattr(study_planner, "get_document_text", _fake_get_document_text)

    result = await StudyPlanGenerationTool().run(document_filename="biology", user_id=str(user.id))

    assert "1 study plan item(s)" in result
    items = (
        await db_session.execute(select(StudyPlanItem).where(StudyPlanItem.document_id == document.id))
    ).scalars().all()
    assert len(items) == 1
    assert result.rstrip().endswith(f"[Study item: plan|{document.id}|biology-notes.txt|1 items]")


# ---------------------------------------------------------------------------
# Registry-level: proves user_id threading reaches these tools through the real
# run_tool() mechanism, the same path the WebSocket chat handler actually uses.
# ---------------------------------------------------------------------------


async def test_run_tool_threads_user_id_through_to_generate_flashcards(free_user_with_document, monkeypatch):
    user, _document = free_user_with_document
    monkeypatch.setattr(flashcards_service, "get_provider", lambda **kwargs: (_flashcards_script(), "fake-model"))
    monkeypatch.setattr(flashcards_service, "get_document_text", _fake_get_document_text)

    result = await run_tool(
        "generate_flashcards", {"document_filename": "biology"}, session_id="unused", user_id=str(user.id)
    )
    assert "biology-notes.txt" in result


# ---------------------------------------------------------------------------
# Bare-topic path -- no uploaded document required.
#
# The self-directed-learner critique this fixes: FSRS/flashcards/practice-exam
# generation was completely unreachable for a student with zero uploaded documents.
# These tools now accept a bare `topic` string as an alternative to a resolved Document,
# generating directly from the model's OWN knowledge in the exact same single provider
# call already made today -- no deep_research chaining, no extra fetches, no added
# latency or cost versus the document-grounded path (asserted explicitly below via
# `len(fake.calls_seen) == 1`, same as the document-grounded tests above).
# ---------------------------------------------------------------------------


@pytest_asyncio.fixture
async def free_user_no_document(db_session):
    """A brand-new account: zero uploaded documents, zero history -- exactly the
    onboarding scenario the self-directed-learner critique found was a dead end."""
    user = User(keycloak_sub=f"test-gen-tools-notopic-{uuid.uuid4()}", plan="free")
    db_session.add(user)
    await db_session.commit()

    yield user

    await db_session.execute(delete(Flashcard).where(Flashcard.user_id == user.id))
    await db_session.execute(
        delete(PracticeExamQuestion).where(
            PracticeExamQuestion.exam_id.in_(select(PracticeExam.id).where(PracticeExam.user_id == user.id))
        )
    )
    await db_session.execute(delete(PracticeExam).where(PracticeExam.user_id == user.id))
    await db_session.execute(delete(StudyPlanItem).where(StudyPlanItem.user_id == user.id))
    await db_session.execute(delete(User).where(User.id == user.id))
    await db_session.commit()


def _flashcards_topic_script():
    return ScriptedToolCallingProvider(
        [
            [
                '{"cards": ['
                '{"front": "What is a matrix?", "back": "A rectangular array of numbers."}, '
                '{"front": "What is a vector space?", '
                '"back": "A set closed under addition and scalar multiplication."}'
                "]}"
            ]
        ]
    )


def _exam_topic_script():
    return ScriptedToolCallingProvider(
        [
            [
                '{"questions": [{"question": "What is a vector?", '
                '"choices": ["A scalar", "A magnitude and direction", "A matrix", "A scalar field"], '
                '"correct_index": 1, "explanation": "A vector has both magnitude and direction."}]}'
            ]
        ]
    )


def _study_plan_topic_script():
    return ScriptedToolCallingProvider(
        [
            [
                '{"items": ['
                '{"title": "Vectors and vector spaces", "due_date": null, '
                '"due_date_text": "Step 1", "notes": "Foundations."}, '
                '{"title": "Matrices and linear transformations", "due_date": null, '
                '"due_date_text": "Step 2", "notes": "Builds on vectors."}'
                "]}"
            ]
        ]
    )


async def test_generate_flashcards_from_bare_topic_with_no_document(
    free_user_no_document, db_session, monkeypatch
):
    user = free_user_no_document
    fake = _flashcards_topic_script()
    monkeypatch.setattr(flashcards_service, "get_provider", lambda **kwargs: (fake, "fake-model"))

    result = await FlashcardGenerationTool().run(topic="linear algebra", user_id=str(user.id))

    assert not result.startswith("Error:")
    assert "2 flashcard(s)" in result
    assert "linear algebra" in result
    # a bare topic has no source document: the marker's id is "-"
    assert result.rstrip().endswith("[Study item: flashcards|-|linear algebra|2 cards]")
    cards = (await db_session.execute(select(Flashcard).where(Flashcard.user_id == user.id))).scalars().all()
    assert len(cards) == 2
    assert all(c.document_id is None for c in cards)
    # The whole point of the corrected design: exactly one provider call, same as the
    # document-grounded path -- no deep_research chaining, no extra cost or latency.
    assert len(fake.calls_seen) == 1


async def test_generate_practice_exam_from_bare_topic_with_no_document(
    free_user_no_document, db_session, monkeypatch
):
    user = free_user_no_document
    fake = _exam_topic_script()
    monkeypatch.setattr(practice_exams_service, "get_provider", lambda **kwargs: (fake, "fake-model"))

    result = await PracticeExamGenerationTool().run(topic="vectors", user_id=str(user.id))

    assert not result.startswith("Error:")
    assert "1-question practice exam" in result
    exams = (
        await db_session.execute(select(PracticeExam).where(PracticeExam.user_id == user.id))
    ).scalars().all()
    assert len(exams) == 1
    assert exams[0].document_id is None
    assert exams[0].title == "vectors"
    assert len(fake.calls_seen) == 1


async def test_generate_study_plan_from_bare_topic_produces_a_real_multi_item_curriculum(
    free_user_no_document, db_session, monkeypatch
):
    """Regression test for the self-directed-learner critique's specific finding: the
    original STUDY_PLAN_PROMPT is semantically a syllabus EXTRACTOR ("only include real,
    gradable items... if the syllabus has no extractable schedule, return
    {"items": []}"), so pointing it at a bare topic with nothing to extract from would
    likely return an empty plan. generate_study_plan must use the genuinely different
    STUDY_PLAN_TOPIC_PROMPT curriculum constructor instead, and produce a real, non-empty,
    multi-item, well-sequenced plan -- not just relax the document gate onto the same
    extraction prompt."""
    user = free_user_no_document
    fake = _study_plan_topic_script()
    monkeypatch.setattr(study_planner, "get_provider", lambda **kwargs: (fake, "fake-model"))

    result = await StudyPlanGenerationTool().run(topic="linear algebra", user_id=str(user.id))

    assert not result.startswith("Error:")
    assert "2 study plan item(s)" in result
    items = (
        await db_session.execute(select(StudyPlanItem).where(StudyPlanItem.user_id == user.id))
    ).scalars().all()
    assert len(items) == 2
    assert all(i.document_id is None for i in items)
    assert all(i.due_date is None for i in items)
    assert all(i.source == "topic_generated" for i in items)
    # Proves the curriculum-construction prompt was actually sent, not the old
    # syllabus-extraction prompt reused verbatim with the topic string stuffed in.
    # A blanket "syllabus" substring ban is too blunt: STUDY_PLAN_TOPIC_PROMPT
    # legitimately says "there is no syllabus... to work from" as honest framing.
    # What actually distinguishes the extraction prompt is its own specific
    # phrasing, not the mere word "syllabus".
    prompt = fake.calls_seen[0]["messages"][0].content
    assert "linear algebra" in prompt
    assert "curriculum" in prompt.lower()
    assert "gradable" not in prompt.lower()
    assert "extractable schedule" not in prompt.lower()
    assert len(fake.calls_seen) == 1


async def test_generate_flashcards_bare_topic_error_message_mentions_topic_option(free_user_no_document):
    user = free_user_no_document
    result = await FlashcardGenerationTool().run(user_id=str(user.id))
    assert result.startswith("Error:")
    assert "topic" in result.lower()


async def test_generate_practice_exam_bare_topic_error_message_mentions_topic_option(free_user_no_document):
    user = free_user_no_document
    result = await PracticeExamGenerationTool().run(user_id=str(user.id))
    assert result.startswith("Error:")
    assert "topic" in result.lower()


async def test_generate_study_plan_bare_topic_error_message_mentions_topic_option(free_user_no_document):
    user = free_user_no_document
    result = await StudyPlanGenerationTool().run(user_id=str(user.id))
    assert result.startswith("Error:")
    assert "topic" in result.lower()


# ---------------------------------------------------------------------------
# Document path is completely unchanged when a document exists and no topic is given --
# same prompt, same single call, same persisted result as before `topic` existed. A
# `topic` passed alongside a document that DOES resolve is ignored: the real document is
# always preferred over general knowledge when one is actually found.
# ---------------------------------------------------------------------------


async def test_generate_flashcards_document_path_ignores_topic_when_document_is_found(
    free_user_with_document, db_session, monkeypatch
):
    user, document = free_user_with_document
    fake = _flashcards_script()
    monkeypatch.setattr(flashcards_service, "get_provider", lambda **kwargs: (fake, "fake-model"))
    monkeypatch.setattr(flashcards_service, "get_document_text", _fake_get_document_text)

    result = await FlashcardGenerationTool().run(
        document_filename="biology", topic="a topic that must be ignored", user_id=str(user.id)
    )

    assert "biology-notes.txt" in result
    assert "a topic that must be ignored" not in result
    prompt = fake.calls_seen[0]["messages"][0].content
    assert "a topic that must be ignored" not in prompt
    cards = (
        await db_session.execute(select(Flashcard).where(Flashcard.document_id == document.id))
    ).scalars().all()
    assert len(cards) == 1
    assert len(fake.calls_seen) == 1


async def test_generate_practice_exam_document_path_ignores_topic_when_document_is_found(
    free_user_with_document, db_session, monkeypatch
):
    user, document = free_user_with_document
    fake = _exam_script()
    monkeypatch.setattr(practice_exams_service, "get_provider", lambda **kwargs: (fake, "fake-model"))
    monkeypatch.setattr(practice_exams_service, "get_document_text", _fake_get_document_text)

    result = await PracticeExamGenerationTool().run(
        document_filename="biology", topic="a topic that must be ignored", user_id=str(user.id)
    )

    assert "biology-notes.txt" in result
    prompt = fake.calls_seen[0]["messages"][0].content
    assert "a topic that must be ignored" not in prompt
    exams = (
        await db_session.execute(select(PracticeExam).where(PracticeExam.document_id == document.id))
    ).scalars().all()
    assert len(exams) == 1
    assert len(fake.calls_seen) == 1


async def test_generate_study_plan_document_path_unchanged_uses_extraction_prompt(
    free_user_with_document, db_session, monkeypatch
):
    """Byte-for-byte behavioral proof that the document-grounded path is untouched: the
    exact same STUDY_PLAN_PROMPT (syllabus extraction) is sent, not the new topic/
    curriculum prompt, and the persisted rows keep source="syllabus_upload"."""
    user, document = free_user_with_document
    fake = _study_plan_script()
    monkeypatch.setattr(study_planner, "get_provider", lambda **kwargs: (fake, "fake-model"))
    monkeypatch.setattr(study_planner, "get_document_text", _fake_get_document_text)

    result = await StudyPlanGenerationTool().run(document_filename="biology", user_id=str(user.id))

    assert "1 study plan item(s)" in result
    prompt = fake.calls_seen[0]["messages"][0].content
    assert prompt == study_planner.STUDY_PLAN_PROMPT.format(
        text=(await _fake_get_document_text(document))[: study_planner.MAX_SYLLABUS_CHARS]
    )
    items = (
        await db_session.execute(select(StudyPlanItem).where(StudyPlanItem.document_id == document.id))
    ).scalars().all()
    assert items[0].source == "syllabus_upload"
    assert len(fake.calls_seen) == 1


# ---------------------------------------------------------------------------
# End-to-end onboarding scenario: a brand-new account with zero documents hits
# get_weak_areas' empty state, follows its own guidance (generate something from a bare
# topic instead of an upload), and that now genuinely succeeds instead of erroring --
# the exact chain the self-directed-learner critique found was broken.
# ---------------------------------------------------------------------------


async def test_onboarding_dead_end_is_fixed_end_to_end(free_user_no_document, db_session, monkeypatch):
    from app.services.weak_areas import format_weak_areas, get_weak_areas
    from app.tools.get_weak_areas import GetWeakAreasTool

    user = free_user_no_document

    # Step 1: brand-new account, zero documents, zero review history -- get_weak_areas
    # must not error, and its empty-state guidance must no longer point the model at a
    # dead end (uploading before anything is possible).
    weak_areas_result = await GetWeakAreasTool().run(user_id=str(user.id))
    assert not weak_areas_result.startswith("Error:")
    areas = await get_weak_areas(db_session, user.id)
    assert areas == []
    assert format_weak_areas(areas) == weak_areas_result
    assert "topic" in weak_areas_result.lower()

    # Step 2: the model follows that guidance and calls generate_flashcards with a bare
    # topic instead of erroring out or telling the student to upload something first --
    # this must now genuinely succeed.
    fake = _flashcards_topic_script()
    monkeypatch.setattr(flashcards_service, "get_provider", lambda **kwargs: (fake, "fake-model"))

    result = await FlashcardGenerationTool().run(topic="linear algebra", user_id=str(user.id))

    assert not result.startswith("Error:")
    assert "2 flashcard(s)" in result
    cards = (await db_session.execute(select(Flashcard).where(Flashcard.user_id == user.id))).scalars().all()
    assert len(cards) == 2
