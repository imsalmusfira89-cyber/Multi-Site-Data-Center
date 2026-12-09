terraform {
  required_version = ">= 1.6.0"

  required_providers {
    hyperv = {
      source  = "taliesins/hyperv"
      version = "~> 1.2.1"
    }
    local = {
      source  = "hashicorp/local"
      version = "~> 2.5.0"
    }
    null = {
      source  = "hashicorp/null"
      version = "~> 3.2.0"
    }
  }
}

provider "hyperv" {
  user            = var.winrm_user
  password        = var.winrm_password
  host            = var.winrm_host
  port            = var.winrm_port
  https           = var.winrm_https
  insecure        = true
  use_ntlm        = var.winrm_use_ntlm
  timeout         = "60s"
  script_path     = "C:/Temp/terraform_%RAND%.cmd"
}
