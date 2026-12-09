.PHONY: help init infra infra-plan routers nodes k8s lb gitops test-backend test-frontend lint build-all destroy

SHELL := /bin/bash
TF_DIR := terraform
ANSIBLE_DIR := ansible
ANSIBLE_INV := $(shell [ -f $(ANSIBLE_DIR)/inventory/hosts.generated.yml ] && echo inventory/hosts.generated.yml || echo inventory/hosts.yml)

help:
	@echo "SNA Multi-Site Virtualized Data Center & DR Platform"
	@echo ""
	@echo "Targets:"
	@echo "  init           Initialize Terraform and validate Ansible/YAML"
	@echo "  infra-plan     Preview Hyper-V infrastructure changes"
	@echo "  infra          Provision Hyper-V switches, VMs, and cloud-init ISOs"
	@echo "  routers        Configure Site A/B routers and WireGuard tunnel"
	@echo "  nodes          Run common OS hardening and kernel prep across all nodes"
	@echo "  k8s            Bootstrap RKE2 HA clusters and kube-vip API VIPs"
	@echo "  lb             Configure HAProxy + keepalived cross-site failover VM"
	@echo "  drift          Run Ansible check-mode configuration drift verification"
	@echo "  gitops         Install Argo CD and apply Site A & Site B app-of-apps"
	@echo "  test-backend   Run backend pytest suite"
	@echo "  test-frontend  Run frontend Vitest suite and TypeScript build"
	@echo "  lint           Run yamllint, ansible-lint, and terraform fmt check"
	@echo "  all            End-to-end configure (routers -> nodes -> k8s -> lb -> gitops)"
	@echo "  destroy        Destroy Terraform-managed Hyper-V infrastructure"

init:
	terraform -chdir=$(TF_DIR) init
	ansible-galaxy collection install -r $(ANSIBLE_DIR)/requirements.yml

infra-plan:
	terraform -chdir=$(TF_DIR) plan

infra:
	terraform -chdir=$(TF_DIR) apply -auto-approve

routers:
	cd $(ANSIBLE_DIR) && ansible-playbook -i $(ANSIBLE_INV) playbooks/routers.yml

nodes:
	cd $(ANSIBLE_DIR) && ansible-playbook -i $(ANSIBLE_INV) playbooks/nodes.yml

k8s:
	cd $(ANSIBLE_DIR) && ansible-playbook -i $(ANSIBLE_INV) playbooks/kubernetes.yml

lb:
	cd $(ANSIBLE_DIR) && ansible-playbook -i $(ANSIBLE_INV) playbooks/loadbalancer.yml

drift:
	cd $(ANSIBLE_DIR) && ansible-playbook -i $(ANSIBLE_INV) playbooks/drift_check.yml

gitops:
	bash gitops/bootstrap/install-argocd.sh

test-backend:
	cd backend && python3 -m pytest -v

test-frontend:
	cd frontend && npm test -- --run && npm run build

lint:
	yamllint -c .yamllint.yml ansible/
	ansible-lint ansible/playbooks/site.yml
	terraform -chdir=$(TF_DIR) fmt -check -recursive

all: routers nodes k8s lb gitops

destroy:
	terraform -chdir=$(TF_DIR) destroy -auto-approve
