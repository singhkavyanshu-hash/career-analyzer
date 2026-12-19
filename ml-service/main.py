from fastapi import FastAPI
from pydantic import BaseModel
from sentence_transformers import SentenceTransformer, util

app = FastAPI()
model = SentenceTransformer("all-MiniLM-L6-v2")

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
    user_embedding = model.encode(user_text, convert_to_tensor=True)

    user_skills_set = {s.strip().lower() for s in data.user_skills}
    user_interests_lower = [i.strip().lower() for i in data.user_interests]

    recommendations = []

    for c in data.careers:
        # 1. Exact weighted skill match
        matched_skills = [s for s in c.skills if s.name.lower() in user_skills_set]
        skill_gaps = [s for s in c.skills if s.name.lower() not in user_skills_set]

        total_importance = sum(s.importance for s in c.skills)
        matched_importance = sum(s.importance for s in matched_skills)
        exact_score = (matched_importance / total_importance) if total_importance > 0 else 0.0

        # 2. Semantic embedding similarity (captures synonyms, related tech & interests)
        role_skills_str = ", ".join(s.name for s in c.skills)
        role_text = f"{c.career}. {c.description or ''}. Required skills: {role_skills_str}"
        role_embedding = model.encode(role_text, convert_to_tensor=True)
        semantic_score = max(0.0, util.cos_sim(user_embedding, role_embedding).item())

        # 3. Hybrid Score: 60% weighted exact match + 40% ML semantic similarity
        hybrid_score = round(((0.6 * exact_score) + (0.4 * semantic_score)) * 100)

        # Interest bonus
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

import io
import json
import pdfplumber
from fastapi import UploadFile, File, Form

@app.post("/parse-resume")
async def parse_resume(
    file: UploadFile = File(...),
    known_skills: str = Form(...)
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

    # 1. Exact normalized match against your PostgreSQL skills table
    detected_skills = [
        skill for skill in skill_vocab
        if skill.lower() in text_lower
    ]

    # 2. Semantic match for variations/phrases
    remaining_skills = [s for s in skill_vocab if s not in detected_skills]
    if remaining_skills and extracted_text.strip():
        lines = [line.strip() for line in extracted_text.splitlines() if len(line.strip()) > 3]
        if lines:
            line_embeddings = model.encode(lines, convert_to_tensor=True)
            skill_embeddings = model.encode(remaining_skills, convert_to_tensor=True)
            cos_scores = util.cos_sim(skill_embeddings, line_embeddings)

            for idx, skill in enumerate(remaining_skills):
                if cos_scores[idx].max().item() >= 0.68:
                    detected_skills.append(skill)

    return {
        "filename": file.filename,
        "resume_text": extracted_text.strip(),
        "extracted_skills": sorted(list(set(detected_skills)))
    }