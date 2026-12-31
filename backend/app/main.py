from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api.routes import auth, briefs, health, share
from app.core.security import rate_limiter

app = FastAPI(title=settings.app_name)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

EXPENSIVE_PATHS = {"/api/briefs", "/api/briefs/"}


@app.middleware("http")
async def limit_request_size(request: Request, call_next):
    # 1MB request size limit
    content_length = request.headers.get("content-length")
    if content_length and int(content_length) > 1_048_576:
        return Response(status_code=413, content="Request too large")
    return await call_next(request)


@app.middleware("http")
async def rate_limit_middleware(request: Request, call_next):
    path = request.url.path
    if path in EXPENSIVE_PATHS and request.method == "POST":
        ip = request.client.host if request.client else "unknown"
        key = f"{ip}:{path}"
        if not rate_limiter.allow(key):
            return Response(status_code=429, content="Rate limit exceeded")
    return await call_next(request)


app.include_router(health.router, prefix="/api")
app.include_router(auth.router, prefix="/api")
app.include_router(briefs.router, prefix="/api")
app.include_router(share.router, prefix="/api")