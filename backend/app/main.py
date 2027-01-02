import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .api import auth, privacy, studio, work, workspace
from .core.config import get_settings
from .core.gateway import Gateway
from .core.observe import set_up_logging
from .execution import engine
from .integrations.sarvam import SarvamError
from .workers import scheduler

set_up_logging(get_settings().is_production)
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
        engine.stop()


_prod = get_settings().is_production
app = FastAPI(title="SAKSHAM API", lifespan=lifespan, docs_url=None if _prod else "/docs",
              redoc_url=None, openapi_url=None if _prod else "/openapi.json")


app.add_middleware(Gateway)


@app.exception_handler(SarvamError)
async def sarvam_problem(_: Request, exc: SarvamError):
    status = CODES.get(exc.code, 422)
    headers = {"Retry-After": "5"} if exc.retryable and status in (429, 503, 504) else None
    return JSONResponse({"detail": exc.message, "code": exc.code}, status, headers)


@app.exception_handler(RequestValidationError)
async def invalid(_: Request, exc: RequestValidationError):
    fields = {str(e["loc"][-1]): e["msg"].removeprefix("Value error, ") for e in exc.errors()}
    return JSONResponse({"detail": {"message": next(iter(fields.values()), "Check your input."), "fields": fields}}, 422)


for module in (auth, workspace, work, studio, privacy):
    app.include_router(module.router)
