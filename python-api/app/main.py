from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.excel_repository import ExcelRepositoryError, init_workbook_if_missing
from app.routers import app_settings, auth, invoices, losses, products, purchases, sales, stats


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    settings.pdf_export_dir.mkdir(parents=True, exist_ok=True)
    init_workbook_if_missing(settings.excel_path)
    print(f"[{settings.pharmacy_name}] Excel: {settings.excel_path}")
    print(f"[{settings.pharmacy_name}] API sans authentification obligatoire (usage local)")
    yield


app = FastAPI(
    title=f"{settings.pharmacy_name} — API Excel",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Sardonix-Api"],
)


@app.middleware("http")
async def _mark_sardonix_api(request: Request, call_next):
    """Permet au front de savoir que la réponse vient bien de cette API (évite les confusions avec un autre service sur le même port)."""
    response = await call_next(request)
    response.headers["X-Sardonix-Api"] = "1"
    return response


app.include_router(auth.router, prefix="/api/v1")
app.include_router(products.router, prefix="/api/v1")
app.include_router(purchases.router, prefix="/api/v1")
app.include_router(sales.router, prefix="/api/v1")
app.include_router(invoices.router, prefix="/api/v1")
app.include_router(stats.router, prefix="/api/v1")
app.include_router(losses.router, prefix="/api/v1")
app.include_router(app_settings.router, prefix="/api/v1")


@app.exception_handler(ExcelRepositoryError)
async def _excel_repository_error(_request: Request, exc: ExcelRepositoryError) -> JSONResponse:
    return JSONResponse(status_code=503, content={"detail": str(exc)})


@app.get("/api/v1/health")
def health():
    from app.schemas import HealthOut

    p = settings.excel_path
    return HealthOut(status="ok", excel_path=str(p), excel_exists=p.exists())
