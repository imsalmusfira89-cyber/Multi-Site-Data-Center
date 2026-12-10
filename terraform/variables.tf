# Windows Hyper-V WinRM Connection
variable "winrm_host" {
  type        = string
  description = "Windows host IP for Hyper-V WinRM connection."
  default     = "127.0.0.1"
}

variable "winrm_port" {
  type        = number
  description = "WinRM port on the Hyper-V host."
  default     = 5985
}

variable "winrm_https" {
  type        = bool
  description = "Use HTTPS for WinRM."
  default     = false
}

variable "winrm_use_ntlm" {
  type        = bool
  description = "Use NTLM authentication instead of Basic over WinRM."
  default     = false
}

variable "winrm_user" {
  type        = string
  description = "Windows administrator username for Hyper-V."
}

variable "winrm_password" {
  type        = string
  description = "Windows administrator password for Hyper-V."
  sensitive   = true
}

# Storage Paths (Keep outside OneDrive to save space and avoid file locks)
variable "hyperv_storage_root" {
  type        = string
  description = "Root folder outside OneDrive for base image, differencing VHDXs, and cloud-init ISOs."
  default     = "C:\\HyperV"
}

variable "base_image_path" {
  type        = string
  description = "Path to the shared Ubuntu 24.04 base VHDX image (8 GB thin disk)."
  default     = "C:\\HyperV\\base-images\\ubuntu-24.04-base.vhdx"
}

variable "vhdx_dir" {
  type        = string
  description = "Directory for per-VM differencing VHDX files."
  default     = "C:\\HyperV\\vhdx"
}

variable "iso_dir" {
  type        = string
  description = "Directory for cloud-init seed ISO files."
  default     = "C:\\HyperV\\isos"
}

# SSH & OS Access
variable "ssh_public_key" {
  type        = string
  description = "SSH public key injected into the 'hp' user on all VMs."
}

variable "default_user" {
  type        = string
  description = "Linux admin username created via cloud-init."
  default     = "hp"
}

# VM Sizing (Total VM RAM = 512 + 1536 + 1024 + 1536 + 1024 = 5,632 MB = 5.5 GB)
variable "router_memory_mb" {
  type        = number
  description = "RAM in MB for router-lb VM."
  default     = 512
}

variable "k3s_server_memory_mb" {
  type        = number
  description = "RAM in MB for each k3s server VM."
  default     = 1536
}

variable "k3s_worker_memory_mb" {
  type        = number
  description = "RAM in MB for each k3s worker VM."
  default     = 1024
}

variable "router_disk_bytes" {
  type        = number
  description = "Max virtual disk size in bytes for router-lb (8 GB)."
  default     = 8589934592
}

variable "node_disk_bytes" {
  type        = number
  description = "Max virtual disk size in bytes for each k3s node (12 GB)."
  default     = 12884901888
}

variable "wan_switch_name" {
  type        = string
  description = "Existing Hyper-V switch providing internet NAT (usually 'Default Switch')."
  default     = "Default Switch"
}

variable "wsl_distro" {
  type        = string
  description = "WSL2 Ubuntu distro used to build cloud-init seed ISOs."
  default     = "Ubuntu-24.04"
}
