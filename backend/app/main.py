import asyncio
import logging
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .api import auth, work, workspace
from .core.config import get_settings
from .execution import engine
from .integrations.sarvam import SarvamError
from .workers import scheduler

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
log = logging.getLogger("saksham.http")
CODES = {"not_configured": 503, "rate_limit": 503, "timeout": 504, "unavailable": 503, "budget": 429,
         "auth": 503, "credits": 503}


@asynccontextmanager
async def lifespan(_: FastAPI):
    task = None
    if get_settings().run_scheduler:
        engine.recover()
        task = asyncio.create_task(scheduler.loop())
    yield
    if task:
        task.cancel()


_prod = get_settings().is_production
app = FastAPI(title="SAKSHAM API", lifespan=lifespan, docs_url=None if _prod else "/docs",
              redoc_url=None, openapi_url=None if _prod else "/openapi.json")


@app.middleware("http")
async def guard(request: Request, call_next):
    # A custom header cannot be sent cross-site without a CORS preflight, which this API never grants.
    if request.method not in ("GET", "HEAD", "OPTIONS") and request.headers.get("x-saksham") != "1":
        return JSONResponse({"detail": "Request refused."}, 403)
    rid, started = uuid.uuid4().hex[:12], time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        log.exception("unhandled error id=%s path=%s", rid, request.url.path)
        return JSONResponse({"detail": "Something went wrong on our side.", "id": rid}, 500)
    response.headers["X-Request-Id"] = rid
    log.info("%s %s %s %.0fms id=%s", request.method, request.url.path, response.status_code,
             (time.perf_counter() - started) * 1000, rid)
    return response


@app.exception_handler(SarvamError)
async def sarvam_problem(_: Request, exc: SarvamError):
    return JSONResponse({"detail": exc.message, "code": exc.code}, CODES.get(exc.code, 422))


@app.exception_handler(RequestValidationError)
async def invalid(_: Request, exc: RequestValidationError):
    fields = {str(e["loc"][-1]): e["msg"].removeprefix("Value error, ") for e in exc.errors()}
    return JSONResponse({"detail": {"message": next(iter(fields.values()), "Check your input."), "fields": fields}}, 422)


for module in (auth, workspace, work):
    app.include_router(module.router)
