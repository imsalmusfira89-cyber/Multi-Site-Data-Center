from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration loaded from environment variables."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    site_name: str = "site-a"
    active_site: str = "site-a"
    database_url: str = "sqlite:///./sna_local.db"
    jwt_secret_key: str = "sna-dev-jwt-secret-key-please-override-in-prod-32b"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 480
    dr_confirmation_token: str = "SNA-DR-CONFIRM-2026"
    prometheus_url: str = "http://kube-prometheus-stack-prometheus.monitoring.svc.cluster.local:9090"
    alertmanager_url: str = "http://kube-prometheus-stack-alertmanager.monitoring.svc.cluster.local:9093"
    site_a_api_url: str = "https://10.10.0.10:6443"
    site_b_api_url: str = "https://10.20.0.10:6443"
    k8s_in_cluster: bool = False
    log_level: str = "INFO"
    cors_origins: str = "http://localhost:5173,http://localhost:8080,https://192.168.100.10"
    auto_seed: bool = True


settings = Settings()
