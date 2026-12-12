# Attached brief — complete requirement-by-requirement coverage

I read the full two-page PDF (`Chat_With_Your_Documents.pdf`). This table tracks each request, product signal, or submission instruction from the brief and the implementation decision. It also marks what remains incomplete so a polished interface is not mistaken for a finished submission.

## Brief and problem

| Brief detail | Implementation / decision |
|---|---|
| **“ViralLens Take-Home: Chat With Your Documents”** | This repository is the named take-home implementation. |
| **Build an app where anyone can sign up, upload their own documents and chat with them.** | Account signup/login; account-scoped document upload; questions over chosen library files. |
| **Build it from scratch, using retrieval-augmented generation (RAG).** | No packaged chat-with-documents product or template. API performs extraction, chunking, ranked retrieval, and answer generation / extractive fallback. |
| **Deadline: 48 hours from receiving this brief.** | The brief's stated deadline is recorded. The actual receipt time is not in the PDF or supplied context, so no deadline timestamp or claim of on-time submission is assumed. |
| **TypeScript throughout: Next.js and Tailwind CSS frontend, Express backend; everything else your choice.** | Next.js 16 App Router + React 19 + Tailwind 3 frontend; Express 4 TypeScript API; TypeScript in both packages. Other chosen components are documented in README. |
| **AI tools expected; Claude Code, Cursor or anything else.** | An AI coding assistant was used. `.cursor/rules/product.mdc` records persistent product/safety constraints. |
| Important information lives in **contracts, policies, manuals, reports** and is tedious to search. | The app accepts supported text-based documents and answers natural-language questions; the app is not domain-specialized. |
| Early user: **“I make real decisions based on these answers. A wrong answer is worse than no answer, and I need to see where each answer came from.”** | Grounding prompt instructs no unsupported answer and numbered citations; every response includes retrieved source excerpts and page labels. Without API key, the app quotes rather than synthesizes. UI warns users to verify. Residual retrieval/model errors are disclosed. |
| Early user: **“My documents are private. Nobody else should ever see them, or anything taken from them.”** | Protected routes; per-request user-ID filtering for list, replacement, deletion, and retrieval; password hashing; document files aren't exposed as static URLs. README discloses that local JSON/files and browser localStorage aren't production security, and that an AI provider receives excerpts if configured. |
| Early user: **“I often upload a newer version of a document. I can't have answers coming from the old one.”** | A same-named upload replaces the same account's old index and file after replacement succeeds. No history/restore; other accounts remain untouched. |
| Early user: **“My files are long PDFs full of tables, not neat text.”** | Long text PDFs are chunked with overlap and approximate page tags. PDF tables can flatten; scanned/image-only PDFs fail clearly because OCR and robust table parsing are not included. This is called out as a top risk and future work, not claimed solved. |
| Early user: **“Half my documents were written by other people. I don't always know what's in them.”** | Uploaded text is treated as untrusted data, never system instructions. Prompt-injection instruction is in both backend generation prompt and AI project rules. This is defense-in-depth, not a guarantee against attacks. |
| Early user: **“When I delete something, I expect it to be gone.”** | Delete removes the index/metadata and local original file and UI confirms product-level removal. README explicitly avoids promising forensic secure erase or backup/cloud deletion. |

## Build and evaluation instructions

| Brief detail | Implementation / decision |
|---|---|
| Build **the first version you would actually ship**; choose features and explain omissions. | README documents scope, trade-offs, omissions, risks, and next steps. It is an MVP prototype; its storage/auth limitations preclude a claim that it is production-hardened. |
| Reviewers will sign up, upload their own documents, and ask questions. | Signup is self-serve; accepted formats are PDF, DOCX, TXT, and Markdown; chat UI supports selected files and visible citations. |
| Test with any documents and build for documents not seen. | Ingestion is format-based rather than keyed to a sample document. Smoke-tested upload and cited question against a temporary TXT document; no broad corpus/evaluation is claimed. |
| Use AI tools, but **build the product yourself**. | Custom product code and RAG path are in the repository. No hosted ready-made product powers the app. Optional Gemini or OpenAI API is only answer generation after local ingestion/retrieval; provider-specific keys are not interchangeable. |
| **No ready-made “chat with your docs” product or template.** | No such product/template dependency used. |
| **Keep secrets out of the repo.** | `.env` is gitignored, `.env.example` contains blank API key, and production API requires a configured JWT secret. Never commit real credentials. |

## Submission checklist

| Deliverable requested | Status |
|---|---|
| Repo with commit history | Git repository initialized with separate commits for project foundation, API/RAG, UI, and brief-traceability docs. |
| Deployed URL **or one command** to start everything | `npm run dev` after `npm install`, from repository root. A working live preview is also started in this workspace; no durable public deployment is claimed. |
| README: how to run it | `README.md` has requirements and commands. |
| README: how it works | Extraction, chunking, retrieval, generation, citations, identity, and deletion described. |
| README: decisions and trade-offs | Covered in sections on privacy/safety, decisions, and omissions. |
| README: what not built and why | Listed explicitly: OCR, a dedicated vector database, relational database, shared workspaces, persisted chat history, streaming, previews, and more. Gemini embeddings are used for semantic retrieval and stored in the local JSON index. |
| README: biggest risks | Extraction/table errors, retrieval misses, hallucinations/prompt injection, citation mapping, tenancy, and prototype storage/token risks. |
| AI setup (CLAUDE.md, Cursor rules, or main prompts) | `.cursor/rules/product.mdc` contains persistent project constraints. |
| One place AI was wrong and how it was caught | README records parser/page-boundary assumption and limitation; page references are approximate if page separators are lost. |
| Short demo video, then hardest decision to defend | README includes a step-by-step recording outline and the decision to prefer cited extractive evidence over confident unsupported output. **A video file has not been recorded/generated in this workspace.** |
