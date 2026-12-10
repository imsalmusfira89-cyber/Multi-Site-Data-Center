#!/usr/bin/env bash
set -euo pipefail

ARGOCD_VERSION="v2.12.6"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

install_site() {
  local site="$1"
  local kubeconfig="${ROOT_DIR}/ansible/.kube/raw-${site}.yaml"
  local root_app="${ROOT_DIR}/gitops/apps/root-${site}.yaml"

  if [ ! -f "$kubeconfig" ]; then
    echo "ERROR: Missing kubeconfig at $kubeconfig. Run Ansible kubernetes playbook first." >&2
    exit 1
  fi

  echo "=== Bootstrapping Argo CD on ${site} ==="
  KUBECONFIG="$kubeconfig" kubectl create namespace argocd --dry-run=client -o yaml | KUBECONFIG="$kubeconfig" kubectl apply -f -
  KUBECONFIG="$kubeconfig" kubectl apply -n argocd -f "https://raw.githubusercontent.com/argoproj/argo-cd/${ARGOCD_VERSION}/manifests/install.yaml"

  echo "Waiting for argocd-server deployment on ${site}..."
  KUBECONFIG="$kubeconfig" kubectl rollout status deployment/argocd-server -n argocd --timeout=300s

  echo "Applying root App-of-Apps for ${site}..."
  KUBECONFIG="$kubeconfig" kubectl apply -f "$root_app"
}

install_site "site-a"
install_site "site-b"

echo "Argo CD bootstrap complete on both Site A and Site B."
