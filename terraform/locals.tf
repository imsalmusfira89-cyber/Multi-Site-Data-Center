locals {
  routers = {
    "site-a-router" = {
      hostname      = "site-a-router"
      site          = "site-a"
      role          = "router"
      memory_mb     = var.router_memory_mb
      vcpu          = var.router_vcpu
      disk_bytes    = var.router_disk_bytes
      primary_ip    = "10.10.0.1/24"
      primary_gw    = ""
      switch_name   = hyperv_network_switch.site_a.name
      mgmt_ip       = "192.168.100.11/24"
      mgmt_gw       = ""
      has_wan       = true
      has_mgmt      = true
    }
    "site-b-router" = {
      hostname      = "site-b-router"
      site          = "site-b"
      role          = "router"
      memory_mb     = var.router_memory_mb
      vcpu          = var.router_vcpu
      disk_bytes    = var.router_disk_bytes
      primary_ip    = "10.20.0.1/24"
      primary_gw    = ""
      switch_name   = hyperv_network_switch.site_b.name
      mgmt_ip       = "192.168.100.12/24"
      mgmt_gw       = ""
      has_wan       = true
      has_mgmt      = true
    }
  }

  load_balancers = {
    "edge-lb-01" = {
      hostname      = "edge-lb-01"
      site          = "shared"
      role          = "loadbalancer"
      memory_mb     = var.lb_memory_mb
      vcpu          = var.lb_vcpu
      disk_bytes    = var.router_disk_bytes
      primary_ip    = "192.168.100.5/24"
      primary_gw    = "192.168.100.1"
      switch_name   = hyperv_network_switch.mgmt.name
      mgmt_ip       = ""
      mgmt_gw       = ""
      has_wan       = true
      has_mgmt      = false
      site_a_ip     = "10.10.0.5/24"
      site_b_ip     = "10.20.0.5/24"
    }
  }

  site_a_cps = {
    for i in range(1, var.control_plane_count + 1) :
    "site-a-cp-0${i}" => {
      hostname    = "site-a-cp-0${i}"
      site        = "site-a"
      role        = "control_plane"
      memory_mb   = var.cp_memory_mb
      vcpu        = var.cp_vcpu
      disk_bytes  = var.node_disk_bytes
      primary_ip  = "10.10.0.${10 + i}/24"
      primary_gw  = "10.10.0.1"
      switch_name = hyperv_network_switch.site_a.name
      mgmt_ip     = "192.168.100.${110 + i}/24"
      mgmt_gw     = ""
      has_wan     = false
      has_mgmt    = true
    }
  }

  site_a_workers = {
    for i in range(1, var.worker_count + 1) :
    "site-a-wk-0${i}" => {
      hostname    = "site-a-wk-0${i}"
      site        = "site-a"
      role        = "worker"
      memory_mb   = var.worker_memory_mb
      vcpu        = var.worker_vcpu
      disk_bytes  = var.node_disk_bytes
      primary_ip  = "10.10.0.${20 + i}/24"
      primary_gw  = "10.10.0.1"
      switch_name = hyperv_network_switch.site_a.name
      mgmt_ip     = "192.168.100.${120 + i}/24"
      mgmt_gw     = ""
      has_wan     = false
      has_mgmt    = true
    }
  }

  site_b_cps = {
    for i in range(1, var.control_plane_count + 1) :
    "site-b-cp-0${i}" => {
      hostname    = "site-b-cp-0${i}"
      site        = "site-b"
      role        = "control_plane"
      memory_mb   = var.cp_memory_mb
      vcpu        = var.cp_vcpu
      disk_bytes  = var.node_disk_bytes
      primary_ip  = "10.20.0.${10 + i}/24"
      primary_gw  = "10.20.0.1"
      switch_name = hyperv_network_switch.site_b.name
      mgmt_ip     = "192.168.100.${210 + i}/24"
      mgmt_gw     = ""
      has_wan     = false
      has_mgmt    = true
    }
  }

  site_b_workers = {
    for i in range(1, var.worker_count + 1) :
    "site-b-wk-0${i}" => {
      hostname    = "site-b-wk-0${i}"
      site        = "site-b"
      role        = "worker"
      memory_mb   = var.worker_memory_mb
      vcpu        = var.worker_vcpu
      disk_bytes  = var.node_disk_bytes
      primary_ip  = "10.20.0.${20 + i}/24"
      primary_gw  = "10.20.0.1"
      switch_name = hyperv_network_switch.site_b.name
      mgmt_ip     = "192.168.100.${220 + i}/24"
      mgmt_gw     = ""
      has_wan     = false
      has_mgmt    = true
    }
  }

  all_vms = merge(
    local.routers,
    local.load_balancers,
    local.site_a_cps,
    local.site_a_workers,
    local.site_b_cps,
    local.site_b_workers
  )
}
