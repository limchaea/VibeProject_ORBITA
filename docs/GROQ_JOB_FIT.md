# Groq job analysis and Job Fit

## Setup

1. Create a Groq API key in the Groq Console.
2. Enter it directly in the ignored project-root `.env` as `GROQ_API_KEY`. The key is read only by FastAPI and must not use a `VITE_` prefix.
3. Set `GROQ_MODEL` to an active model ID. The configured default is `openai/gpt-oss-120b`; both GPT-OSS 120B and 20B are in Groq's current supported-model and rate-limit lists.
4. Keep `FIREBASE_PROJECT_ID` set to the Firebase project ID used by the web app. Install backend packages and restart FastAPI after changing `.env`.

The Groq integration uses the OpenAI-compatible Chat Completions endpoint. One analysis request contains the job posting and selected member records together. The existing deterministic client-side fit score remains authoritative and is stored with the generated narrative.

## Behavior and privacy

- Analysis runs only after a signed-in member explicitly clicks the analysis button. Existing history is reused for unchanged input; explicit reanalysis creates a new history record.
- The backend validates the caller's Firebase ID token, then reads only that UID's application, profile and records through Firestore REST. Only relevant career records are sent to Groq. Account name, email, phone and address are excluded; email, Korean phone and address-like text are redacted server-side.
- JSON output is validated before it is returned. Related experience titles are restricted to titles found in the selected records. The model is instructed not to invent the member's skills, experience, certificates or score.
- Results remain at `users/{uid}/jobFitAnalyses/{analysisId}` and use the existing Firestore rules and analysis-history format. Previously saved analysis documents are not deleted.
- The server retries only transient HTTP 500, 502, 503 and 504 errors, with a maximum of three attempts total and exponential delay plus jitter. Authentication, bad requests, permission errors and 429 are not retried.
- Provider logs contain model, status, sanitized provider error text and usage counts, never the API key or prompt contents.

## Model and limits

Groq's current docs list `openai/gpt-oss-120b` and `openai/gpt-oss-20b`, both with JSON Object and JSON Schema support. Public limits vary by plan; check the account's Limits page for exact quotas. A model's presence in public docs does not prove availability for a particular account. The account is checked when a request is made with its configured key.
