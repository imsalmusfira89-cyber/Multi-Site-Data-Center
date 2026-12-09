#!/usr/bin/env bash
set -euo pipefail

OUTPUT_VHDX="${1:-/mnt/c/HyperV/base-images/ubuntu-24.04-base.vhdx}"
IMG_URL="https://cloud-images.ubuntu.com/noble/current/noble-server-cloudimg-amd64.img"
WORK_DIR="/tmp/ubuntu-base-build"

mkdir -p "$WORK_DIR" "$(dirname "$OUTPUT_VHDX")"

echo "[1/3] Downloading Ubuntu 24.04 Noble cloud image..."
curl -fL --progress-bar "$IMG_URL" -o "$WORK_DIR/noble.img"

echo "[2/3] Converting qcow2/img to Hyper-V VHDX (subformat=dynamic)..."
qemu-img convert -f qcow2 -O vhdx -o subformat=dynamic "$WORK_DIR/noble.img" "$OUTPUT_VHDX"

echo "[3/3] Resizing base VHDX to 40G..."
qemu-img resize "$OUTPUT_VHDX" 40G

rm -rf "$WORK_DIR"
echo "Done. Base image ready at: $OUTPUT_VHDX"
