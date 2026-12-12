# ViralLens — Chat With Your Documents

A first-party, from-scratch implementation of the attached ViralLens take-home brief. The product lets a person create an account, privately upload documents, ask questions across selected files, and inspect cited source passages. It is a working MVP, not a production security or legal-compliance claim.

## Start locally

Requirements: Node.js 20.9+ and npm.

```bash
cp api/.env.example api/.env
# Set JWT_SECRET to a long random value. Add GEMINI_API_KEY or OPENAI_API_KEY for AI-generated answers; both are optional.
npm install
npm run dev
```

Open **http://localhost:3000**. The Express API listens on port 4000 and Next.js proxies `/api/*` to it. Sign up with a valid email and a password of at least 10 characters. Local accounts/documents persist in `api/storage/` (created at first run and intentionally gitignored).

To start the built app, run `npm run build` then `npm start`. For a separately hosted API, set `API_INTERNAL_URL` in the web runtime to the API origin. Do not expose storage files as static assets.

## Stack

- **Web:** TypeScript, Next.js 16 (App Router), React 19, Tailwind CSS 3, Lucide icons.
- **API:** TypeScript, Node.js, Express 4, Zod validation.
- **Identity:** bcryptjs password hashing, signed JWT bearer tokens; 7-day tokens.
- **Persistence:** atomic JSON metadata store and per-document private files on local disk. For the low-traffic Render assessment deployment, `render.yaml` mounts persistent disk storage at `/var/data`. This is a deliberate single-instance MVP trade-off, not a transactional or multi-instance database. See [`DEPLOYMENT.md`](DEPLOYMENT.md) for Vercel + Render setup.
- **Ingestion:** `pdf-parse` for text-based PDFs, Mammoth for DOCX, UTF-8 for TXT/Markdown. Page-oriented text chunks target 1,100 characters with 160-character overlap.
- **Retrieval:** in-process BM25-like lexical ranking over each authenticated user’s chunks. Top five passages are sent to answer generation.
- **Generation:** supports Google Gemini and OpenAI. A Gemini key uses the Gemini Interactions API (default model `gemini-3.5-flash-lite`, configurable with `GEMINI_MODEL`, with `store=false`); an OpenAI key uses Chat Completions (default `gpt-4o-mini`, configurable with `OPENAI_MODEL`). `AI_PROVIDER=gemini` or `AI_PROVIDER=openai` can select explicitly; if blank, a configured Gemini key is preferred, then OpenAI. The provider receives only retrieved passages and grounding instructions. Without a usable key, the app uses a visible `AI off · passage match only` indicator and returns the closest matching sentence (or says it cannot find a sufficiently relevant passage), rather than pretending a model answered.

## Configure AI generation

For a Google AI Studio key, place it in `api/.env` as `GEMINI_API_KEY=your-key` and set `AI_PROVIDER=gemini` (or leave `AI_PROVIDER` blank to auto-detect). Set `GEMINI_MODEL=gemini-3.5-flash-lite` (the current recommended default in this project) or another Gemini model enabled for your key. Do **not** put a Google key in `OPENAI_API_KEY`: that variable is only for an OpenAI key. OpenAI and Gemini keys authenticate to different provider endpoints and are not interchangeable. Restart `npm run dev` after editing `.env`. Provider billing, quotas, and model access apply separately; a Gemini API key may be subject to Google AI Studio limits.

## How it works

1. Signup/login validates input, hashes the password, and returns a signed bearer token. Protected routes verify that token.
2. Upload accepts one PDF, DOCX, TXT, or Markdown file, with a configurable 20 MB default limit. Text is extracted in memory and split into page-tagged overlapping passages. Image-only/scanned PDFs are rejected because OCR is not implemented.
3. Document metadata and passage text are stored beneath the account-scoped document record. Original upload bytes are stored privately by opaque document ID, not by user-provided path.
4. Same-name uploads replace the prior document for that account, so the old chunks are not included in future searches. Other accounts are unaffected.
5. Each chat request is filtered to the authenticated account and, when supplied, the selected document IDs. Lexical ranking picks up to five passages. The answer response includes exact source document names, extracted page numbers, and excerpts.
6. Delete removes the document metadata/index and local original file. This removes it from the product's searchable data; it is **not** a promise of forensic secure erasure, backup deletion, or cloud-provider deletion.

## Privacy and safety choices

- All document listing, search, replacement, and deletion are account-scoped server-side. The frontend does not fetch files directly.
- Passwords are salted and hashed. JWTs are stored in browser `localStorage` in this MVP; XSS would make token theft possible. A production deployment should use short-lived access tokens/rotating refresh tokens in secure, HttpOnly, SameSite cookies, strong secret management, rate limiting, and CSRF controls.
- Upload size/type checks and basename sanitization prevent arbitrary path selection. Extracted document text is passed as untrusted evidence, not instructions. AI prompt-injection defenses reduce risk but cannot guarantee immunity.
- The LLM provider receives the question and selected retrieved excerpts when an API key is configured. Do not upload sensitive data unless your provider/data-processing policy permits it. The API key remains server-side.
- This simple JSON store is suitable only for a single-process local demo. For a real deployment, use transactional per-user PostgreSQL, durable private object storage, tenant-scoped vector/keyword indexes, backups/retention policy, secrets manager, observability, abuse controls, and a security review.

## Decisions, trade-offs, and intentionally omitted

- **Trust over confident fluency:** citations are always returned. The no-key mode quotes evidence rather than pretending to reason. AI mode says when evidence is insufficient and requires numbered citations. Users are reminded to verify important facts.
- **Tables/long files:** parsing and chunking support long text PDFs and preserve approximate page boundaries. PDF tables may flatten or lose relationships; scanned PDFs need OCR. We intentionally don't claim full table fidelity.
- **Replacing a version:** same-name uploads are treated as a replacement within an account. There is no version history/restore in this first version; this prevents accidental retrieval from a stale version.
- **Deleting:** removes the record, index text, and local file. No audit/recovery bin or cryptographic erase is implemented.
- **No OCR, shared workspaces, billing, admin portal, document previews, exports, streaming responses, chat-history database, semantic embeddings/vector DB, or evaluation suite.** These would add scope and services; OCR/table extraction, stronger persistence/security, and retrieval evaluation are the largest next steps.
- **Storage:** JSON/local disk makes the project runnable with one command but has no multi-process locking, database transaction guarantees, cloud durability, or backup. Do not use it for production or sensitive real-world decisions.

## Risks and testing notes

Biggest product risks: extraction errors (especially tables/scans), retrieval misses, model hallucination or prompt injection, source/page mapping inaccuracies, cross-tenant data leakage if future routes bypass auth, and local-storage/JWT or JSON-store weaknesses. A relevant passage is not proof that the answer is complete or current. Human review is required for contracts, policies, and consequential decisions.

Suggested manual smoke test: create two accounts; upload a text-based PDF/TXT to the first; ask a question and inspect citations; upload a revised same-named file and confirm the old answer is not retrievable; sign into the second account and verify the first account's file is absent; delete the file and confirm it disappears; try an unsupported file, empty/scanned PDF, and a file above the size limit. Also try an injected instruction inside a document and verify the app treats it as data.

## AI setup / provenance

- Project instruction file: [`.cursor/rules/product.mdc`](.cursor/rules/product.mdc).
- This implementation was developed with an AI coding assistant; no external AI coding agent configuration is required to run the app.
- **Example of an AI mistake caught:** an early assumption was that a PDF parser would preserve page boundaries reliably. The implementation therefore splits extracted PDF text on form-feed page separators, but extraction libraries may omit or normalize those separators. Page citations are consequently approximate when a PDF parser does not retain boundaries. Verify page references against the original; a production version should use page-by-page PDF extraction and tests against a document corpus.

## Demo video outline (record separately)

1. Sign up, upload a text PDF and a TXT file, then ask a question that needs both.
2. Show the answer and open/read its numbered source excerpts and page tags.
3. Upload a revised same-named file, ask again, then delete it; demonstrate that only the newest version remains searchable.
4. Show a second account has an empty isolated library.
5. **Decision to defend:** avoid giving confident free-form answers in local/no-key mode. Show quoted retrieval evidence with citations instead. For consequential use, inspect the documents and validate extraction/retrieval before relying on the answer.

## Repository notes

See [`BRIEF-COVERAGE.md`](BRIEF-COVERAGE.md) for a sentence-by-sentence traceability checklist against the attached brief, including explicit incomplete deliverables. Secrets are not committed. Copy `api/.env.example` to `api/.env` for local configuration. `api/storage/` and all environment files are ignored by Git.
