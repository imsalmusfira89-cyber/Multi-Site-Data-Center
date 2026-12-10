locals {
  # 5 VMs total: 1 router-lb + 2 Site A k3s nodes + 2 Site B k3s nodes
  all_vms = {
    "router-lb" = {
      hostname       = "router-lb"
      site           = "shared"
      role           = "router_lb"
      memory_mb      = var.router_memory_mb
      vcpu           = 1
      disk_bytes     = var.router_disk_bytes
      primary_switch = hyperv_network_switch.site_a.name
      primary_ip     = "10.10.0.1/24"
      primary_gw     = ""
      site_b_ip      = "10.20.0.1/24"
      mgmt_ip        = "192.168.100.10/24"
    }
    "site-a-server" = {
      hostname       = "site-a-server"
      site           = "site-a"
      role           = "k3s_server"
      memory_mb      = var.k3s_server_memory_mb
      vcpu           = 2
      disk_bytes     = var.node_disk_bytes
      primary_switch = hyperv_network_switch.site_a.name
      primary_ip     = "10.10.0.11/24"
      primary_gw     = "10.10.0.1"
      site_b_ip      = ""
      mgmt_ip        = "192.168.100.111/24"
    }
    "site-a-worker" = {
      hostname       = "site-a-worker"
      site           = "site-a"
      role           = "k3s_worker"
      memory_mb      = var.k3s_worker_memory_mb
      vcpu           = 1
      disk_bytes     = var.node_disk_bytes
      primary_switch = hyperv_network_switch.site_a.name
      primary_ip     = "10.10.0.21/24"
      primary_gw     = "10.10.0.1"
      site_b_ip      = ""
      mgmt_ip        = "192.168.100.121/24"
    }
    "site-b-server" = {
      hostname       = "site-b-server"
      site           = "site-b"
      role           = "k3s_server"
      memory_mb      = var.k3s_server_memory_mb
      vcpu           = 2
      disk_bytes     = var.node_disk_bytes
      primary_switch = hyperv_network_switch.site_b.name
      primary_ip     = "10.20.0.11/24"
      primary_gw     = "10.20.0.1"
      site_b_ip      = ""
      mgmt_ip        = "192.168.100.211/24"
    }
    "site-b-worker" = {
      hostname       = "site-b-worker"
      site           = "site-b"
      role           = "k3s_worker"
      memory_mb      = var.k3s_worker_memory_mb
      vcpu           = 1
      disk_bytes     = var.node_disk_bytes
      primary_switch = hyperv_network_switch.site_b.name
      primary_ip     = "10.20.0.21/24"
      primary_gw     = "10.20.0.1"
      site_b_ip      = ""
      mgmt_ip        = "192.168.100.221/24"
    }
  }
}
