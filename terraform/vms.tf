# Thin differencing disks sharing the single Ubuntu 24.04 base VHDX
resource "hyperv_vhd" "vm_disk" {
  for_each = local.all_vms

  path        = "${var.vhdx_dir}\\${each.key}.vhdx"
  parent_path = var.base_image_path
  size        = each.value.disk_bytes
}

resource "hyperv_machine_instance" "vm" {
  for_each = local.all_vms

  name                         = each.key
  generation                   = 2
  processor_count              = each.value.vcpu
  memory_startup_bytes         = each.value.memory_mb * 1024 * 1024
  static_memory                = true
  dynamic_memory               = false
  automatic_start_action       = "StartIfRunning"
  automatic_stop_action        = "ShutDown"
  checkpoint_type              = "Disabled"
  guest_controlled_cache_types = true
  low_memory_mapped_io_space   = 536870912
  high_memory_mapped_io_space  = 34359738368
  wait_for_ips_timeout         = 300
  wait_for_ips_poll_period     = 5

  vm_firmware {
    enable_secure_boot = "Off"
    boot_order {
      boot_type           = "HardDiskDrive"
      controller_number   = 0
      controller_location = 0
    }
    boot_order {
      boot_type           = "DvdDrive"
      controller_number   = 0
      controller_location = 1
    }
  }

  hard_disk_drives {
    path                = hyperv_vhd.vm_disk[each.key].path
    controller_type     = "Scsi"
    controller_number   = 0
    controller_location = 0
  }

  dvd_drives {
    path                = "${var.iso_dir}\\${each.key}-cidata.iso"
    controller_number   = 0
    controller_location = 1
  }

  # eth0: Site A (for router-lb and Site A nodes) or Site B (for Site B nodes)
  network_adaptors {
    name         = "eth0-site"
    switch_name  = each.value.primary_switch
    wait_for_ips = false
  }

  # eth1 (router-lb only): Site B internal switch
  dynamic "network_adaptors" {
    for_each = each.value.role == "router_lb" ? [1] : []
    content {
      name         = "eth1-site-b"
      switch_name  = hyperv_network_switch.site_b.name
      wait_for_ips = false
    }
  }

  # Management NIC (eth2 on router-lb, eth1 on k3s nodes) for Windows/WSL2 access
  network_adaptors {
    name         = "eth-mgmt"
    switch_name  = hyperv_network_switch.mgmt.name
    wait_for_ips = false
  }

  # WAN NIC (eth3 on router-lb only) for internet access via Hyper-V Default Switch
  dynamic "network_adaptors" {
    for_each = each.value.role == "router_lb" ? [1] : []
    content {
      name         = "eth3-wan"
      switch_name  = var.wan_switch_name
      wait_for_ips = false
    }
  }

  depends_on = [
    null_resource.seed_iso,
    hyperv_vhd.vm_disk
  ]
}
