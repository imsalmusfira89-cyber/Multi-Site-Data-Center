import logging
from typing import Any

from kubernetes import client, config

from app.config import settings
from app.schemas import NodeItem

logger = logging.getLogger(__name__)


def _baseline_nodes(site_filter: str | None = None) -> list[NodeItem]:
    nodes = [
        NodeItem(
            name="site-a-cp-01",
            site_id="site-a",
            role="control-plane",
            ip="10.10.0.11",
            status="Ready",
            cpu_percent=24.5,
            memory_percent=48.2,
            kubelet_version="v1.30.5+rke2r1",
        ),
        NodeItem(
            name="site-a-wk-01",
            site_id="site-a",
            role="worker",
            ip="10.10.0.21",
            status="Ready",
            cpu_percent=38.1,
            memory_percent=54.7,
            kubelet_version="v1.30.5+rke2r1",
        ),
        NodeItem(
            name="site-b-cp-01",
            site_id="site-b",
            role="control-plane",
            ip="10.20.0.11",
            status="Ready",
            cpu_percent=16.0,
            memory_percent=41.0,
            kubelet_version="v1.30.5+rke2r1",
        ),
        NodeItem(
            name="site-b-wk-01",
            site_id="site-b",
            role="worker",
            ip="10.20.0.21",
            status="Ready",
            cpu_percent=19.4,
            memory_percent=43.8,
            kubelet_version="v1.30.5+rke2r1",
        ),
    ]
    if site_filter:
        return [n for n in nodes if n.site_id == site_filter]
    return nodes


def get_cluster_nodes(site_id: str | None = None) -> tuple[list[NodeItem], str]:
    """Query live Kubernetes API when in-cluster, else return baseline topology nodes."""
    if not settings.k8s_in_cluster:
        return _baseline_nodes(site_id), "topology-baseline"

    try:
        config.load_incluster_config()
        v1 = client.CoreV1Api()
        k8s_nodes = v1.list_node(_request_timeout=3).items
        result: list[NodeItem] = []
        for node in k8s_nodes:
            name = node.metadata.name or "unknown"
            labels = node.metadata.labels or {}
            inferred_site = "site-b" if "site-b" in name else "site-a"
            if site_id and inferred_site != site_id:
                continue
            role = (
                "control-plane"
                if "node-role.kubernetes.io/control-plane" in labels
                else "worker"
            )
            addresses = node.status.addresses or []
            internal_ip = next(
                (a.address for a in addresses if a.type == "InternalIP"),
                "0.0.0.0",
            )
            conditions = node.status.conditions or []
            ready = any(c.type == "Ready" and c.status == "True" for c in conditions)
            kubelet_ver = (
                node.status.node_info.kubelet_version if node.status.node_info else "unknown"
            )
            result.append(
                NodeItem(
                    name=name,
                    site_id=inferred_site,
                    role=role,
                    ip=internal_ip,
                    status="Ready" if ready else "NotReady",
                    cpu_percent=0.0,
                    memory_percent=0.0,
                    kubelet_version=kubelet_ver,
                )
            )
        return result, "live-k8s"
    except Exception as exc:
        logger.warning("Falling back to topology baseline after K8s API error: %s", exc)
        return _baseline_nodes(site_id), "topology-baseline"


def get_pod_counts(site_id: str) -> tuple[int, int]:
    """Return (running_pods, total_pods) for the requested site."""
    if not settings.k8s_in_cluster:
        return (18, 18) if site_id == "site-a" else (15, 15)
    try:
        config.load_incluster_config()
        v1 = client.CoreV1Api()
        pods = v1.list_pod_for_all_namespaces(_request_timeout=3).items
        total = len(pods)
        running = sum(1 for p in pods if p.status and p.status.phase in ("Running", "Succeeded"))
        return running, total
    except Exception as exc:
        logger.warning("Unable to query pod counts: %s", exc)
        return (0, 0)


def create_velero_backup_crd(backup_name: str, namespaces: list[str]) -> dict[str, Any]:
    """Submit a Velero Backup custom resource when running inside Kubernetes."""
    if not settings.k8s_in_cluster:
        return {"mode": "recorded-offline", "backup_name": backup_name}
    try:
        config.load_incluster_config()
        custom_api = client.CustomObjectsApi()
        body = {
            "apiVersion": "velero.io/v1",
            "kind": "Backup",
            "metadata": {"name": backup_name, "namespace": "velero"},
            "spec": {
                "includedNamespaces": namespaces,
                "defaultVolumesToFsBackup": True,
                "ttl": "168h0m0s",
            },
        }
        custom_api.create_namespaced_custom_object(
            group="velero.io",
            version="v1",
            namespace="velero",
            plural="backups",
            body=body,
        )
        return {"mode": "live-k8s", "backup_name": backup_name}
    except Exception as exc:
        logger.warning("Velero CRD submission fallback: %s", exc)
        return {"mode": "recorded-fallback", "backup_name": backup_name, "error": str(exc)}
