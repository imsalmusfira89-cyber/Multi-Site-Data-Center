#!/usr/bin/env bash
set -euo pipefail

OUTPUT_VHDX="${1:-/mnt/c/HyperV/base-images/ubuntu-24.04-base.vhdx}"
IMG_URL="https://cloud-images.ubuntu.com/noble/current/noble-server-cloudimg-amd64.img"
WORK_DIR="/tmp/ubuntu-base-build"

mkdir -p "$WORK_DIR" "$(dirname "$OUTPUT_VHDX")"

echo "[1/3] Downloading Ubuntu 24.04 Noble cloud image (~600 MB)..."
curl -fL --progress-bar "$IMG_URL" -o "$WORK_DIR/noble.img"

echo "[2/3] Converting to thin/dynamic Hyper-V VHDX..."
qemu-img convert -f qcow2 -O vhdx -o subformat=dynamic "$WORK_DIR/noble.img" "$OUTPUT_VHDX"

echo "[3/3] Sizing base VHDX virtual limit to 8G (must be <= child differencing disks)..."
qemu-img resize "$OUTPUT_VHDX" 8G

rm -rf "$WORK_DIR"
echo "Done. Base image ready at: $OUTPUT_VHDX"
du -h "$OUTPUT_VHDX"
