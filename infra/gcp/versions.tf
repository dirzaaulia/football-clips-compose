terraform {
  required_version = ">= 1.8.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.0"
    }
  }

  # The state bucket is created once by scripts/security/bootstrap-gcp.sh (free tier, no cost).
  backend "gcs" {
    prefix = "football-clips/gcp"
  }
}

provider "google" {
  project = var.project_id
}
