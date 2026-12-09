variable "winrm_host" {
  type        = string
  description = "Windows host IP or hostname for Hyper-V WinRM connection."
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

variable "base_image_path" {
  type        = string
  description = "Absolute Windows path to the prepared Ubuntu 24.04 base VHDX image."
  default     = "C:\\HyperV\\base-images\\ubuntu-24.04-base.vhdx"
}

variable "vhdx_dir" {
  type        = string
  description = "Directory for per-VM differencing VHDX files (must be outside OneDrive)."
  default     = "C:\\HyperV\\vhdx"
}

variable "iso_dir" {
  type        = string
  description = "Directory for cloud-init seed ISO files (must be outside OneDrive)."
  default     = "C:\\HyperV\\isos"
}

variable "ssh_public_key" {
  type        = string
  description = "SSH public key injected into the 'hp' user on all VMs."
}

variable "default_user" {
  type        = string
  description = "Default Linux admin user provisioned via cloud-init."
  default     = "hp"
}

variable "control_plane_count" {
  type        = number
  description = "Number of Kubernetes control-plane VMs per site (1 for scaled-down, 3 for HA)."
  default     = 1

  validation {
    condition     = contains([1, 3], var.control_plane_count)
    error_message = "control_plane_count must be 1 (scaled-down) or 3 (HA quorum)."
  }
}

variable "worker_count" {
  type        = number
  description = "Number of Kubernetes worker VMs per site (1 for scaled-down, 2+ for HA)."
  default     = 1

  validation {
    condition     = var.worker_count >= 1 && var.worker_count <= 5
    error_message = "worker_count must be between 1 and 5."
  }
}

variable "router_memory_mb" {
  type        = number
  description = "RAM in MB allocated to each router VM."
  default     = 1024
}

variable "lb_memory_mb" {
  type        = number
  description = "RAM in MB allocated to the HAProxy/keepalived VM."
  default     = 1024
}

variable "cp_memory_mb" {
  type        = number
  description = "RAM in MB allocated to each control-plane VM."
  default     = 3072
}

variable "worker_memory_mb" {
  type        = number
  description = "RAM in MB allocated to each worker VM."
  default     = 4096
}

variable "router_vcpu" {
  type        = number
  description = "vCPU count per router VM."
  default     = 1
}

variable "lb_vcpu" {
  type        = number
  description = "vCPU count for HAProxy/keepalived VM."
  default     = 1
}

variable "cp_vcpu" {
  type        = number
  description = "vCPU count per control-plane VM."
  default     = 2
}

variable "worker_vcpu" {
  type        = number
  description = "vCPU count per worker VM."
  default     = 2
}

variable "node_disk_bytes" {
  type        = number
  description = "Virtual disk size in bytes for Kubernetes nodes (default 40 GiB)."
  default     = 42949672960
}

variable "router_disk_bytes" {
  type        = number
  description = "Virtual disk size in bytes for router and LB VMs (default 15 GiB)."
  default     = 16106127360
}

variable "wan_switch_name" {
  type        = string
  description = "Existing Hyper-V switch providing internet NAT (typically 'Default Switch')."
  default     = "Default Switch"
}

variable "wsl_distro" {
  type        = string
  description = "WSL distro name used to invoke cloud-localds for generating cloud-init seed ISOs."
  default     = "Ubuntu-24.04"
}
