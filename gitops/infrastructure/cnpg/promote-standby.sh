#!/usr/bin/env bash
set -euo pipefail

KUBECONFIG_SITE_B="${1:-ansible/.kube/raw-site-b.yaml}"

echo "[1/3] Checking current CloudNativePG replica cluster status on Site B..."
KUBECONFIG="$KUBECONFIG_SITE_B" kubectl get cluster sna-postgres -n database

echo "[2/3] Promoting Site B standby cluster to standalone primary (replica.enabled=false)..."
KUBECONFIG="$KUBECONFIG_SITE_B" kubectl patch cluster sna-postgres -n database --type merge \
  -p '{"spec":{"replica":{"enabled":false}}}'

echo "[3/3] Waiting for Site B PostgreSQL primary pod readiness..."
KUBECONFIG="$KUBECONFIG_SITE_B" kubectl wait --for=condition=ClusterReady cluster/sna-postgres -n database --timeout=180s

echo "Promotion complete. Site B PostgreSQL is now Read/Write primary."
