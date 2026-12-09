output "vm_summary" {
  description = "Summary of all provisioned Hyper-V virtual machines and IPs."
  value = {
    for name, vm in local.all_vms : name => {
      role       = vm.role
      site       = vm.site
      primary_ip = vm.primary_ip
      mgmt_ip    = vm.mgmt_ip
      vcpu       = vm.vcpu
      memory_mb  = vm.memory_mb
    }
  }
}

output "switches" {
  description = "Hyper-V virtual switches created for Site A, Site B, and Management."
  value = {
    site_a = hyperv_network_switch.site_a.name
    site_b = hyperv_network_switch.site_b.name
    mgmt   = hyperv_network_switch.mgmt.name
  }
}

resource "local_file" "ansible_inventory" {
  filename = "${path.module}/../ansible/inventory/hosts.generated.yml"
  content = templatefile("${path.module}/templates/ansible-inventory.tftpl", {
    default_user   = var.default_user
    site_a_cps     = local.site_a_cps
    site_a_workers = local.site_a_workers
    site_b_cps     = local.site_b_cps
    site_b_workers = local.site_b_workers
  })
}
