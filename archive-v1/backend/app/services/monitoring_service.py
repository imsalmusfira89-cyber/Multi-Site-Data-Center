import logging
from datetime import datetime, timezone

import httpx
from prometheus_client import Counter, Gauge

from app.config import settings
from app.schemas import AlertItem

logger = logging.getLogger(__name__)

DR_FAILOVERS_TOTAL = Counter(
    "sna_dr_failovers_total",
    "Total disaster recovery failover/failback operations executed",
    ["action", "target_site"],
)
DR_LAST_RTO_SECONDS = Gauge(
    "sna_dr_last_rto_seconds",
    "Most recently measured Recovery Time Objective in seconds",
)
DR_LAST_RPO_SECONDS = Gauge(
    "sna_dr_last_rpo_seconds",
    "Most recently measured Recovery Point Objective in seconds",
)
BACKUP_OPERATIONS_TOTAL = Counter(
    "sna_backup_operations_total",
    "Total backup and restore actions triggered via API",
    ["operation", "site_id"],
)


def fetch_alertmanager_alerts() -> list[AlertItem]:
    """Query Alertmanager v2 API, returning baseline status alerts if offline."""
    url = f"{settings.alertmanager_url.rstrip('/')}/api/v2/alerts"
    try:
        with httpx.Client(timeout=2.5) as client:
            resp = client.get(url)
            resp.raise_for_status()
            raw_alerts = resp.json()
            parsed: list[AlertItem] = []
            for idx, item in enumerate(raw_alerts):
                labels = item.get("labels", {})
                annotations = item.get("annotations", {})
                parsed.append(
                    AlertItem(
                        id=item.get("fingerprint", f"am-{idx}"),
                        name=labels.get("alertname", "UnknownAlert"),
                        severity=labels.get("severity", "warning"),
                        site_id=labels.get("site", settings.site_name),
                        state=item.get("status", {}).get("state", "active"),
                        summary=annotations.get("summary", annotations.get("description", "Active alert")),
                        starts_at=item.get("startsAt", datetime.now(timezone.utc).isoformat()),
                    )
                )
            return parsed
    except Exception as exc:
        logger.debug("Alertmanager unreachable (%s); returning empty live alert list", exc)
        return []


def check_prometheus_ready() -> bool:
    """Probe Prometheus readiness endpoint."""
    url = f"{settings.prometheus_url.rstrip('/')}/-/ready"
    try:
        with httpx.Client(timeout=1.5) as client:
            resp = client.get(url)
            return resp.status_code == 200
    except Exception:
        return False
