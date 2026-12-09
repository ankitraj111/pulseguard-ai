"""Policy indexer & retriever for fraud_policy.md and retention_policy.md (ChromaDB + slim fallback)."""

from __future__ import annotations

import math
import re
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Any

try:
    import chromadb
    from chromadb.api.types import Documents, EmbeddingFunction, Embeddings, Space
    from sklearn.feature_extraction.text import HashingVectorizer

    HAS_CHROMA = True
except ImportError:
    chromadb = None  # type: ignore[assignment]
    HAS_CHROMA = False


if HAS_CHROMA:

    class LocalHashingEmbeddingFunction(EmbeddingFunction[Documents]):
        """Zero-network, deterministic n-gram L2-normalized embedding function for ChromaDB."""

        def __init__(self, n_features: int = 384) -> None:
            self.n_features = n_features
            self._vectorizer = HashingVectorizer(
                n_features=n_features,
                ngram_range=(1, 2),
                alternate_sign=False,
                norm="l2",
                lowercase=True,
            )

        def __call__(self, input: Documents) -> Embeddings:
            matrix = self._vectorizer.transform(list(input))
            return matrix.toarray().astype("float32").tolist()

        @staticmethod
        def name() -> str:
            return "pulseguard_local_hashing_v1"

        def default_space(self) -> Space:
            return "cosine"

        def supported_spaces(self) -> list[Space]:
            return ["cosine", "l2", "ip"]

        def get_config(self) -> dict[str, Any]:
            return {"n_features": self.n_features}

        @staticmethod
        def build_from_config(config: dict[str, Any]) -> "LocalHashingEmbeddingFunction":
            return LocalHashingEmbeddingFunction(n_features=int(config.get("n_features", 384)))


@dataclass
class RetrievedPolicyChunk:
    chunk_id: str
    source: str
    section: str
    content: str
    distance: float


def _chunk_markdown(path: Path) -> list[dict[str, str]]:
    """Split a policy markdown document by heading sections."""
    text = path.read_text(encoding="utf-8")
    sections = re.split(r"(?=^#{2,3}\s+)", text, flags=re.MULTILINE)
    chunks: list[dict[str, str]] = []
    for idx, sec in enumerate(sections):
        cleaned = sec.strip()
        if not cleaned or len(cleaned) < 25:
            continue
        first_line = cleaned.splitlines()[0].lstrip("#").strip()
        chunks.append(
            {
                "id": f"{path.stem}__sec_{idx}",
                "source": path.name,
                "section": first_line,
                "content": cleaned,
            }
        )
    return chunks


def _tokenize(text: str) -> Counter[str]:
    tokens = re.findall(r"[a-z0-9_]+", text.lower())
    return Counter(tokens)


def _cosine_distance(a: Counter[str], b: Counter[str]) -> float:
    if not a or not b:
        return 1.0
    dot = sum(a[k] * b[k] for k in set(a) & set(b))
    norm_a = math.sqrt(sum(v * v for v in a.values()))
    norm_b = math.sqrt(sum(v * v for v in b.values()))
    if norm_a == 0.0 or norm_b == 0.0:
        return 1.0
    return max(0.0, 1.0 - (dot / (norm_a * norm_b)))


class PolicyKnowledgeBase:
    """Indexes company policy markdown files into ChromaDB (with pure-Python cosine fallback)."""

    def __init__(
        self,
        policies_dir: str | Path,
        persist_dir: str | Path | None = None,
        collection_name: str = "pulseguard_policies",
    ) -> None:
        self.policies_dir = Path(policies_dir)
        self.persist_dir = Path(persist_dir) if persist_dir else None
        self._memory_chunks: list[dict[str, Any]] = []
        self.collection = None

        if HAS_CHROMA:
            try:
                self.embedding_fn = LocalHashingEmbeddingFunction()
                if self.persist_dir is not None:
                    self.persist_dir.mkdir(parents=True, exist_ok=True)
                    self.client = chromadb.PersistentClient(path=str(self.persist_dir))
                else:
                    self.client = chromadb.EphemeralClient()

                self.collection = self.client.get_or_create_collection(
                    name=collection_name,
                    embedding_function=self.embedding_fn,
                    metadata={"hnsw:space": "cosine"},
                )
            except Exception:
                self.collection = None

        self.indexed_chunks = self._index_policies()

    def _index_policies(self) -> int:
        if not self.policies_dir.exists():
            return 0

        all_chunks: list[dict[str, str]] = []
        for md_file in sorted(self.policies_dir.glob("*.md")):
            all_chunks.extend(_chunk_markdown(md_file))

        if not all_chunks:
            return 0

        self._memory_chunks = [
            {**c, "tokens": _tokenize(c["content"])} for c in all_chunks
        ]

        if self.collection is not None:
            self.collection.upsert(
                ids=[c["id"] for c in all_chunks],
                documents=[c["content"] for c in all_chunks],
                metadatas=[
                    {"source": c["source"], "section": c["section"]} for c in all_chunks
                ],
            )
        return len(all_chunks)

    def retrieve(self, query: str, top_k: int = 3) -> list[RetrievedPolicyChunk]:
        """Query ChromaDB (or pure-Python cosine index) for relevant policy sections."""
        if self.indexed_chunks == 0:
            return []

        n_results = min(top_k, self.indexed_chunks)

        if self.collection is not None:
            res = self.collection.query(query_texts=[query], n_results=n_results)
            ids = res.get("ids", [[]])[0]
            docs = res.get("documents", [[]])[0]
            metas = res.get("metadatas", [[]])[0]
            dists = res.get("distances", [[]])[0]
            return [
                RetrievedPolicyChunk(
                    chunk_id=str(cid),
                    source=str((meta or {}).get("source", "policy.md")),
                    section=str((meta or {}).get("section", "Policy Rule")),
                    content=str(doc),
                    distance=float(dist),
                )
                for cid, doc, meta, dist in zip(ids, docs, metas, dists)
            ]

        q_tok = _tokenize(query)
        scored = [
            (
                _cosine_distance(q_tok, item["tokens"]),
                item,
            )
            for item in self._memory_chunks
        ]
        scored.sort(key=lambda pair: pair[0])
        return [
            RetrievedPolicyChunk(
                chunk_id=item["id"],
                source=item["source"],
                section=item["section"],
                content=item["content"],
                distance=round(dist, 4),
            )
            for dist, item in scored[:n_results]
        ]

    def list_all_chunks(self) -> list[dict[str, str]]:
        """Return all indexed policy chunks."""
        return [
            {
                "id": c["id"],
                "source": c["source"],
                "section": c["section"],
                "content": c["content"],
            }
            for c in self._memory_chunks
        ]
