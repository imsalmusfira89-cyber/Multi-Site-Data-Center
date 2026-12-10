output "vm_summary" {
  description = "Summary of all 5 provisioned Hyper-V VMs, IPs, CPU, and RAM."
  value = {
    for name, vm in local.all_vms : name => {
      role       = vm.role
      site       = vm.site
      primary_ip = vm.primary_ip
      mgmt_ip    = vm.mgmt_ip
      vcpu       = vm.vcpu
      memory_mb  = vm.memory_mb
      disk_gb    = vm.disk_bytes / 1073741824
    }
  }
}

output "switches" {
  description = "Hyper-V virtual switches created by Terraform."
  value = {
    site_a = hyperv_network_switch.site_a.name
    site_b = hyperv_network_switch.site_b.name
    mgmt   = hyperv_network_switch.mgmt.name
  }
}

output "storage_paths" {
  description = "Host directories used for VHDX and ISO storage."
  value = {
    base_image_path = var.base_image_path
    vhdx_dir        = var.vhdx_dir
    iso_dir         = var.iso_dir
  }
}

resource "local_file" "ansible_inventory" {
  filename = "${path.module}/../ansible/inventory/hosts.generated.yml"
  content = templatefile("${path.module}/templates/ansible-inventory.tftpl", {
    default_user = var.default_user
  })
}
