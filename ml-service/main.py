import io
import json
import os
import numpy as np
import pdfplumber
import requests
from fastapi import FastAPI, File, Form, UploadFile
from pydantic import BaseModel

app = FastAPI()

HF_TOKEN = os.getenv("HF_TOKEN", "")
HF_API_URL = (
    "https://api-inference.huggingface.co/pipeline/feature-extraction/"
    "sentence-transformers/all-MiniLM-L6-v2"
)


def get_embeddings(texts: list[str]) -> np.ndarray:
    """Fetch normalized embeddings from Hugging Face Inference API."""
    if not texts:
        return np.array([])
    headers = {"Authorization": f"Bearer {HF_TOKEN}"} if HF_TOKEN else {}
    resp = requests.post(
        HF_API_URL,
        headers=headers,
        json={"inputs": texts, "options": {"wait_for_model": True}},
        timeout=30,
    )
    resp.raise_for_status()
    return np.array(resp.json(), dtype=np.float32)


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
    user_profile_parts = []
    if data.user_skills:
        user_profile_parts.append("Skills: " + ", ".join(data.user_skills))
    if data.user_interests:
        user_profile_parts.append("Interests: " + ", ".join(data.user_interests))
    if data.education:
        user_profile_parts.append("Education: " + data.education)

    user_text = ". ".join(user_profile_parts) if user_profile_parts else "general software"

    role_texts = [
        f"{c.career}. {c.description or ''}. Required skills: {', '.join(s.name for s in c.skills)}"
        for c in data.careers
    ]

    # Single batched API call for user + all careers
    try:
        all_embs = get_embeddings([user_text] + role_texts)
        user_emb = all_embs[0]
        role_embs = all_embs[1:]
    except Exception:
        user_emb = None
        role_embs = [None] * len(data.careers)

    user_skills_set = {s.strip().lower() for s in data.user_skills}
    user_interests_lower = [i.strip().lower() for i in data.user_interests]

    recommendations = []

    for idx, c in enumerate(data.careers):
        matched_skills = [s for s in c.skills if s.name.lower() in user_skills_set]
        skill_gaps = [s for s in c.skills if s.name.lower() not in user_skills_set]

        total_importance = sum(s.importance for s in c.skills)
        matched_importance = sum(s.importance for s in matched_skills)
        exact_score = (matched_importance / total_importance) if total_importance > 0 else 0.0

        if user_emb is not None and role_embs[idx] is not None:
            semantic_score = max(0.0, cosine_sim(user_emb, role_embs[idx]))
        else:
            semantic_score = exact_score

        hybrid_score = round(((0.6 * exact_score) + (0.4 * semantic_score)) * 100)

        if any(interest in c.career.lower() for interest in user_interests_lower):
            hybrid_score = min(hybrid_score + 5, 100)

        recommendations.append({
            "careerId": c.id,
            "career": c.career,
            "description": c.description,
            "matchScore": hybrid_score,
            "exactScore": round(exact_score * 100),
            "semanticScore": round(semantic_score * 100),
            "matchedSkills": [s.name for s in matched_skills],
            "skillGaps": [s.name for s in skill_gaps],
            "roadmap": c.roadmap,
        })

    recommendations.sort(key=lambda x: x["matchScore"], reverse=True)
    return {"recommendations": recommendations[:5]}


@app.post("/parse-resume")
async def parse_resume(
    file: UploadFile = File(...),
    known_skills: str = Form(...),
):
    pdf_bytes = await file.read()
    extracted_text = ""

    with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
        for page in pdf.pages:
            page_text = page.extract_text()
            if page_text:
                extracted_text += page_text + "\n"

    text_lower = extracted_text.lower()
    skill_vocab: list[str] = json.loads(known_skills)

    # 1. Exact normalized match against PostgreSQL skills table
    detected_skills = [skill for skill in skill_vocab if skill.lower() in text_lower]

    # 2. Semantic match for remaining skills via HF Inference API
    remaining_skills = [s for s in skill_vocab if s not in detected_skills]
    lines = [line.strip() for line in extracted_text.splitlines() if len(line.strip()) > 3]

    if remaining_skills and lines:
        try:
            skill_embs = get_embeddings(remaining_skills)
            line_embs = get_embeddings(lines[:40])
            for i, skill in enumerate(remaining_skills):
                max_sim = max(cosine_sim(skill_embs[i], le) for le in line_embs)
                if max_sim >= 0.68:
                    detected_skills.append(skill)
        except Exception:
            pass

    return {
        "filename": file.filename,
        "resume_text": extracted_text.strip(),
        "extracted_skills": sorted(list(set(detected_skills))),
    }