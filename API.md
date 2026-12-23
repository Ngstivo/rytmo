# Public probes

GET /health returns 200 with data.status alive. GET /ready returns 200 with data.status ready only when the foundation marker is readable within the database timeout. Configuration, network or schema failure yields 503 with error.code UNAVAILABLE. Unknown paths yield 404 NOT_FOUND. Unexpected failures yield 500 INTERNAL_ERROR.

Each response carries requestId and X-Request-ID. Responses use no-store. Logs contain route category, status, durationMs and requestId. Business API prefix /api/v1 is reserved.
