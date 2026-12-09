resource "hyperv_vhd" "vm_disk" {
  for_each = local.all_vms

  path        = "${var.vhdx_dir}\\${each.key}.vhdx"
  parent_path = var.base_image_path
  size        = each.value.disk_bytes
}

resource "hyperv_machine_instance" "vm" {
  for_each = local.all_vms

  name                                    = each.key
  generation                              = 2
  processor_count                         = each.value.vcpu
  memory_startup_bytes                    = each.value.memory_mb * 1024 * 1024
  static_memory                           = true
  dynamic_memory                          = false
  automatic_start_action                  = "StartIfRunning"
  automatic_stop_action                   = "ShutDown"
  checkpoint_type                         = "Disabled"
  guest_controlled_cache_types            = true
  low_memory_mapped_io_space              = 536870912
  high_memory_mapped_io_space             = 34359738368
  wait_for_ips_timeout                    = 300
  wait_for_ips_poll_period                = 5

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

  # eth0: Primary network (Site A, Site B, or Mgmt for LB)
  network_adaptors {
    name        = "eth0-primary"
    switch_name = each.value.switch_name
    wait_for_ips = false
  }

  # eth1: Management switch for routers/nodes, OR WAN switch for LB
  dynamic "network_adaptors" {
    for_each = each.value.has_mgmt ? [1] : []
    content {
      name         = "eth1-mgmt"
      switch_name  = hyperv_network_switch.mgmt.name
      wait_for_ips = false
    }
  }

  # Router WAN uplink (Default Switch)
  dynamic "network_adaptors" {
    for_each = each.value.has_wan && each.value.role == "router" ? [1] : []
    content {
      name         = "eth2-wan"
      switch_name  = var.wan_switch_name
      wait_for_ips = false
    }
  }

  # LB WAN + Site A + Site B interfaces
  dynamic "network_adaptors" {
    for_each = each.value.role == "loadbalancer" ? [1] : []
    content {
      name         = "eth1-wan"
      switch_name  = var.wan_switch_name
      wait_for_ips = false
    }
  }

  dynamic "network_adaptors" {
    for_each = each.value.role == "loadbalancer" ? [1] : []
    content {
      name         = "eth2-site-a"
      switch_name  = hyperv_network_switch.site_a.name
      wait_for_ips = false
    }
  }

  dynamic "network_adaptors" {
    for_each = each.value.role == "loadbalancer" ? [1] : []
    content {
      name         = "eth3-site-b"
      switch_name  = hyperv_network_switch.site_b.name
      wait_for_ips = false
    }
  }

  depends_on = [
    null_resource.seed_iso,
    hyperv_vhd.vm_disk
  ]
}
