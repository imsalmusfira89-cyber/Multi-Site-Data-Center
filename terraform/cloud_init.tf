resource "local_file" "user_data" {
  for_each = local.all_vms

  filename = "${path.module}/.generated/${each.key}/user-data"
  content = templatefile("${path.module}/templates/user-data.tftpl", {
    hostname       = each.value.hostname
    default_user   = var.default_user
    ssh_public_key = var.ssh_public_key
  })
}

resource "local_file" "meta_data" {
  for_each = local.all_vms

  filename = "${path.module}/.generated/${each.key}/meta-data"
  content  = "instance-id: ${each.key}\nlocal-hostname: ${each.value.hostname}\n"
}

resource "local_file" "network_config" {
  for_each = local.all_vms

  filename = "${path.module}/.generated/${each.key}/network-config"
  content = templatefile("${path.module}/templates/network-config.tftpl", {
    role       = each.value.role
    primary_ip = each.value.primary_ip
    primary_gw = each.value.primary_gw
    has_mgmt   = each.value.has_mgmt
    mgmt_ip    = each.value.mgmt_ip
    has_wan    = each.value.has_wan
    site_a_ip  = lookup(each.value, "site_a_ip", "")
    site_b_ip  = lookup(each.value, "site_b_ip", "")
  })
}

resource "null_resource" "seed_iso" {
  for_each = local.all_vms

  triggers = {
    user_data_sha      = local_file.user_data[each.key].content_sha256
    meta_data_sha      = local_file.meta_data[each.key].content_sha256
    network_config_sha = local_file.network_config[each.key].content_sha256
    iso_path           = "${var.iso_dir}\\${each.key}-cidata.iso"
  }

  provisioner "local-exec" {
    interpreter = ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File"]
    command = join(" ", [
      "${path.module}/scripts/create-seed-iso.ps1",
      "-GeneratedDir", "${path.module}/.generated/${each.key}",
      "-OutputIso", "${var.iso_dir}\\${each.key}-cidata.iso",
      "-WslDistro", var.wsl_distro
    ])
  }

  depends_on = [
    local_file.user_data,
    local_file.meta_data,
    local_file.network_config
  ]
}
