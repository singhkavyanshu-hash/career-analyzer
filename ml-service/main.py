import io
import json
import logging
import os
import re
from threading import Lock

import numpy as np
import pdfplumber
import requests
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from pydantic import BaseModel

app = FastAPI()

logger = logging.getLogger("uvicorn.error")
EMBEDDING_BACKEND = os.getenv("EMBEDDING_BACKEND", "hf").strip().lower()
if EMBEDDING_BACKEND not in {"hf", "local"}:
    raise ValueError("EMBEDDING_BACKEND must be hf or local")

HF_TOKEN = os.getenv("HF_TOKEN", "").strip()
HF_API_URL = (
    "https://router.huggingface.co/hf-inference/models/"
    "sentence-transformers/all-MiniLM-L6-v2/pipeline/feature-extraction"
)
MAX_PDF_SIZE = 5 * 1024 * 1024
SKILL_ALIASES = {"html5": "html", "css3": "css"}


_local_model = None
_model_lock = Lock()


def embeddings_enabled() -> bool:
    return EMBEDDING_BACKEND == "local" or bool(HF_TOKEN)


def local_embeddings(texts: list[str]) -> list:
    """Load the optional CPU model once per worker, including on concurrent requests."""
    global _local_model
    with _model_lock:
        if _local_model is None:
            from fastembed import TextEmbedding

            _local_model = TextEmbedding(model_name="sentence-transformers/all-MiniLM-L6-v2")
    return list(_local_model.embed(texts))


def get_embeddings(texts: list[str]) -> np.ndarray:
    """Return one finite, nonzero embedding per text, or fail as a batch."""
    if EMBEDDING_BACKEND == "local":
        try:
            raw = local_embeddings(texts)
        except Exception as exc:
            # FastEmbed, its downloader and ONNX Runtime can raise different errors.
            raise ValueError(f"Local embedding failed: {type(exc).__name__}") from exc
    else:
        if not HF_TOKEN:
            raise ValueError("No HF_TOKEN configured")
        resp = requests.post(
            HF_API_URL,
            headers={"Authorization": f"Bearer {HF_TOKEN}"},
            json={"inputs": texts, "truncate": True},
            timeout=30,
        )
        resp.raise_for_status()
        raw = resp.json()
    vectors = np.asarray(raw, dtype=np.float32)
    if (vectors.ndim != 2 or vectors.shape[0] != len(texts)
            or not np.isfinite(vectors).all()
            or np.any(np.linalg.norm(vectors, axis=1) == 0)):
        raise ValueError("Unexpected embedding response")
    return vectors


def cosine_sim(a: np.ndarray, b: np.ndarray) -> float:
    denom = np.linalg.norm(a) * np.linalg.norm(b)
    if denom == 0:
        return 0.0
    return float(np.dot(a, b) / denom)


class SkillItem(BaseModel):
    name: str
    importance: float = 1.0


class CareerItem(BaseModel):
    id: int
    career: str
    description: str | None = ""
    roadmap: list[str] = []
    skills: list[SkillItem] = []


class HybridAnalysisRequest(BaseModel):
    user_skills: list[str]
    user_interests: list[str] = []
    education: str = ""
    careers: list[CareerItem]


@app.get("/")
def health():
    return {"status": "ok", "service": "career-analyzer-ml"}


@app.post("/analyze")
def analyze_career(data: HybridAnalysisRequest):
    user_skills = list(dict.fromkeys(
        SKILL_ALIASES.get(skill, skill)
        for skill in (value.strip().lower() for value in data.user_skills)
        if skill
    ))
    user_profile_parts = []
    if user_skills:
        user_profile_parts.append("Skills: " + ", ".join(user_skills))
    if data.user_interests:
        user_profile_parts.append("Interests: " + ", ".join(data.user_interests))
    if data.education:
        user_profile_parts.append("Education: " + data.education)

    user_text = ". ".join(user_profile_parts) if user_profile_parts else "general software"

    role_texts = [
        f"{c.career}. {c.description or ''}. Required skills: {', '.join(s.name for s in c.skills)}"
        for c in data.careers
    ]

    # A missing token or failed batch must not masquerade as a semantic score.
    embeddings = None
    if embeddings_enabled() and role_texts:
        try:
            embeddings = get_embeddings([user_text] + role_texts)
        except (requests.RequestException, ValueError, TypeError, OverflowError) as exc:
            logger.warning("Using weighted skills only: %s", type(exc.__cause__ or exc).__name__)

    user_skills_set = set(user_skills)
    user_interests_lower = [i.strip().lower() for i in data.user_interests]

    recommendations = []

    for idx, c in enumerate(data.careers):
        matched_skills = [s for s in c.skills if s.name.lower() in user_skills_set]
        skill_gaps = [s for s in c.skills if s.name.lower() not in user_skills_set]

        total_importance = sum(s.importance for s in c.skills)
        matched_importance = sum(s.importance for s in matched_skills)
        exact_score = (matched_importance / total_importance) if total_importance > 0 else 0.0

        if embeddings is not None:
            semantic_score = max(0.0, cosine_sim(embeddings[0], embeddings[idx + 1]))
            hybrid_score = round((0.6 * exact_score + 0.4 * semantic_score) * 100)
        else:
            semantic_score = None
            hybrid_score = round(exact_score * 100)

        if any(interest and interest in c.career.lower() for interest in user_interests_lower):
            hybrid_score = min(hybrid_score + 5, 100)

        recommendations.append({
            "careerId": c.id,
            "career": c.career,
            "description": c.description,
            "matchScore": hybrid_score,
            "exactScore": round(exact_score * 100),
            "semanticScore": round(semantic_score * 100) if semantic_score is not None else None,
            "scoringMode": "hybrid" if semantic_score is not None else "skills_only",
            "matchedSkills": [s.name for s in matched_skills],
            "skillGaps": [s.name for s in skill_gaps],
            "roadmap": c.roadmap,
        })

    recommendations.sort(key=lambda x: x["matchScore"], reverse=True)
    return {"recommendations": recommendations[:5]}


def match_skills(text: str, vocabulary: list[str]) -> list[str]:
    """Match whole skill names, including punctuation such as C++ and Node.js."""
    normalized = " ".join(text.casefold().split())
    matches = []
    for skill in vocabulary:
        phrase = " ".join(skill.casefold().split())
        if not phrase:
            continue
        names = [phrase] + [alias for alias, name in SKILL_ALIASES.items() if name == phrase]
        pattern = r"(?<![\w+#])(?:" + "|".join(map(re.escape, names)) + r")(?![\w+#])"
        if re.search(pattern, normalized):
            matches.append(skill)
    return matches


@app.post("/parse-resume")
def parse_resume(
    file: UploadFile = File(...),
    known_skills: str = Form(...),
):
    pdf_bytes = file.file.read(MAX_PDF_SIZE + 1)
    if len(pdf_bytes) > MAX_PDF_SIZE:
        raise HTTPException(413, "PDF exceeds the 5 MiB limit.")
    if not pdf_bytes.startswith(b"%PDF-"):
        raise HTTPException(415, "Upload a PDF document.")
    try:
        skill_vocab = json.loads(known_skills)
        if not isinstance(skill_vocab, list) or not all(isinstance(s, str) for s in skill_vocab):
            raise ValueError("Invalid vocabulary")
    except ValueError:
        raise HTTPException(422, "Expected a list of known skills.") from None

    try:
        with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
            if len(pdf.pages) > 20:
                raise HTTPException(422, "Use a resume with at most 20 pages.")
            extracted_text = "\n".join(page.extract_text() or "" for page in pdf.pages).strip()
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(422, "Use a readable, unencrypted PDF.") from None
    if not extracted_text:
        raise HTTPException(422, "No text found. Use a text-based PDF or enter skills manually.")

    detected_skills = match_skills(extracted_text, skill_vocab)
    remaining_skills = [s for s in skill_vocab if s not in detected_skills]
    lines = [line.strip() for line in extracted_text.splitlines() if len(line.strip()) > 3]
    mode = "keywords"
    if embeddings_enabled() and remaining_skills and lines:
        try:
            skill_embs = get_embeddings(remaining_skills)
            line_embs = get_embeddings(lines[:40])
            for i, skill in enumerate(remaining_skills):
                if max(cosine_sim(skill_embs[i], line) for line in line_embs) >= 0.68:
                    detected_skills.append(skill)
            mode = "hybrid"
        except (requests.RequestException, ValueError, TypeError, OverflowError) as exc:
            logger.warning("Using resume keywords only: %s", type(exc.__cause__ or exc).__name__)

    return {
        "filename": file.filename,
        "extraction_mode": mode,
        "extracted_skills": sorted(set(detected_skills)),
    }
