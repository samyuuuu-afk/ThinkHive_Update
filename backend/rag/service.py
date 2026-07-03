from __future__ import annotations
from core.context import TenantContext
from core.embeddings import EmbeddingService
from core.retrieval import QdrantRetrievalService, RetrievedChunk
from rag.models import Citation, QueryRequest, QueryResponse


def get_system_prompt(language: str = "en") -> str:
    """Get system prompt in the specified language."""
    language_instructions = {
        "en": "Respond in English.",
        "ta": "Tamil-ல் பதிலளிக்கவும்.",
        "te": "Telugu-లో సమాధానమివ్వండి.",
        "hi": "हिंदी में जवाब दें।",
        "mr": "मराठीमध्ये उत्तर द्या।",
    }
    lang_instruction = language_instructions.get(language, "Respond in English.")
    
    return f"""You are ThinkHive, an enterprise knowledge assistant.
Rules:
1. Answer ONLY from the provided context passages
2. Cite sources as [DocumentName, Page X] after each claim
3. If the answer is not in the context say: "I could not find this in your knowledge base."
4. Never fabricate information. Be concise and professional.
5. {lang_instruction}"""


class LLMService:
    def __init__(self):
        self._groq = None
        self._gemini = None
        self._init()

    def _init(self):
        from config import settings
        groq_key = settings.groq_api_key.get_secret_value() if settings.groq_api_key else None
        if groq_key:
            try:
                from groq import Groq
                self._groq = Groq(api_key=groq_key)
            except Exception as e:
                print(f"Groq init: {e}")
        google_key = settings.google_api_key.get_secret_value() if settings.google_api_key else None
        if google_key and not self._groq:
            try:
                import google.generativeai as genai
                genai.configure(api_key=google_key)
                self._gemini = genai.GenerativeModel("gemini-1.5-flash")
            except Exception as e:
                print(f"Gemini init: {e}")

    async def generate(self, query: str, chunks: list[RetrievedChunk], language: str = "en") -> str:
        if not chunks:
            langs = {
                "ta": "உங்கள் அறிவு நிலையத்தில் இதை நான் கண்டறிய முடியவில்லை. முதலில் ஆவணங்களை பதிவேற்றவும்.",
                "te": "మీ జ్ఞాన భాండారంలో నేను ఇది కనుగొనలేకపోయాను. ముందుగా డాక్యుమెంట్‌లను అపుడేట్ చేయండి.",
                "hi": "मैं आपके ज्ञान आधार में यह नहीं खोज सका। कृपया पहले दस्तावेज़ अपलोड करें।",
                "mr": "मला आपल्या ज्ञान आधारात हे सापडले नाही. कृपया प्रथम दस्तऐवज अपलोड करा.",
                "en": "I could not find relevant information in your knowledge base. Please upload documents first."
            }
            return langs.get(language, langs["en"])
        
        context = "\n\n---\n\n".join(
            f"[{c.metadata.get('document_name','Doc')}, Page {c.metadata.get('page_number',1)}]:\n{c.text}"
            for c in chunks[:5]
        )
        user_msg = f"Context:\n{context}\n\nQuestion: {query}\n\nAnswer with citations:"
        if self._groq:
            return await self._groq_gen(user_msg, language)
        if self._gemini:
            return await self._gemini_gen(user_msg, language)
        return f"*LLM not configured. Add GROQ_API_KEY or GOOGLE_API_KEY to .env*\n\nRelevant content found:\n\n{context[:600]}"

    async def _groq_gen(self, msg: str, language: str = "en") -> str:
        import asyncio
        system_prompt = get_system_prompt(language)
        try:
            r = await asyncio.get_event_loop().run_in_executor(None, lambda: self._groq.chat.completions.create(
                model="openai/gpt-oss-120b",
                messages=[{"role": "system", "content": system_prompt}, {"role": "user", "content": msg}],
                max_tokens=1000, temperature=0.1
            ))
            return r.choices[0].message.content
        except Exception as e:
            return f"LLM error: {e}"

    async def _gemini_gen(self, msg: str, language: str = "en") -> str:
        import asyncio
        system_prompt = get_system_prompt(language)
        try:
            r = await asyncio.get_event_loop().run_in_executor(None, lambda: self._gemini.generate_content(f"{system_prompt}\n\n{msg}"))
            return r.text
        except Exception as e:
            return f"LLM error: {e}"


_llm = None

def get_llm():
    global _llm
    if _llm is None:
        _llm = LLMService()
    return _llm


async def run_rag(context: TenantContext, request: QueryRequest) -> QueryResponse:
    embedder = EmbeddingService()
    retrieval = QdrantRetrievalService()
    llm = get_llm()

    vec = await embedder.embed_text(request.query)
    chunks = await retrieval.search(context, vec, limit=request.limit)

    # Confidence scoring
    if chunks:
        score = min(1.0, sum(c.final_score for c in chunks[:3]) / min(3, len(chunks)))
        label = "high" if score > 0.85 else "medium" if score >= 0.70 else "low"
    else:
        score, label = 0.0, "low"

    # Simple contradiction check
    contradiction = False
    if len(chunks) >= 2:
        texts = [c.text.lower() for c in chunks]
        for a, b in [("is required","is not required"),("must not","must"),("not allowed","allowed")]:
            if any(a in t for t in texts) and any(b in t for t in texts):
                contradiction = True
                break

    # Get language from request and pass to LLM
    language = getattr(request, 'language', 'en')
    answer = await llm.generate(request.query, chunks, language)
    return QueryResponse(
        answer=answer, confidence=score, confidence_label=label,
        contradiction_flag=contradiction,
        citations=[Citation(
            document_id=c.document_id, chunk_id=c.chunk_id, score=c.final_score,
            document_name=c.metadata.get("document_name",""),
            page_number=c.metadata.get("page_number",1),
            text_snippet=c.text[:200]
        ) for c in chunks]
    )
