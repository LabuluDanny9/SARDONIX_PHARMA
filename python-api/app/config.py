from pathlib import Path
from typing import Any

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_REPO_ROOT = Path(__file__).resolve().parent.parent.parent
_DEFAULT_EXCEL = _REPO_ROOT / "SARDONYX_PHARMA_SYSTEM_FINAL.xlsx"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    data_dir: Path = Path(__file__).resolve().parent.parent / "data"
    excel_file: Path | None = Field(
        default=None,
        validation_alias="EXCEL_PATH",
        description="Fichier Excel (absolu ou relatif à la racine du dépôt).",
    )

    @field_validator("data_dir", mode="before")
    @classmethod
    def _parse_data_dir(cls, v: Any) -> Path:
        if v is None or v == "":
            return Path(__file__).resolve().parent.parent / "data"
        return Path(v)

    @field_validator("excel_file", mode="before")
    @classmethod
    def _parse_excel(cls, v: Any) -> Path | None:
        if v is None or v == "":
            return None
        return Path(v)

    jwt_secret: str = "change-me-in-production-use-long-random-string"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 480
    pharmacy_name: str = Field(
        default="SARDONIX PHARMA",
        validation_alias="PHARMACY_NAME",
        description="Nom affiché (interface, factures PDF, titre API).",
    )

    @property
    def excel_path(self) -> Path:
        if self.excel_file is not None:
            p = self.excel_file
            return p if p.is_absolute() else (_REPO_ROOT / p).resolve()
        if _DEFAULT_EXCEL.is_file():
            return _DEFAULT_EXCEL.resolve()
        return (self.data_dir / "pharmacie.xlsx").resolve()

    @property
    def users_path(self) -> Path:
        return self.data_dir / "users.json"

    @property
    def pdf_export_dir(self) -> Path:
        return self.data_dir / "factures_pdf"


settings = Settings()
