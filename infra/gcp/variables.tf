variable "project_id" {
  description = "Google Cloud / Firebase project id that owns the Android API key."
  type        = string
}

variable "key_uid" {
  description = "Id of the existing Firebase Android API key (the last part of its resource name). Found automatically by the drift workflow."
  type        = string
}

variable "android_package_name" {
  description = "Android application id allowed to use the key."
  type        = string
  default     = "com.dirzaaulia.footballclips"
}

variable "android_sha1_fingerprints" {
  description = "SHA-1 fingerprints (upload key and Play app-signing key) allowed to use the key. Public values, safe to commit."
  type        = list(string)
}

variable "firebase_api_services" {
  description = "Google APIs the key may call. Mirrors the 27 services Firebase set on the key; removing one can break the app."
  type        = list(string)
  default = [
    "firebasedatabase.googleapis.com",
    "firebasehosting.googleapis.com",
    "firebaserules.googleapis.com",
    "sqladmin.googleapis.com",
    "cloudconfig.googleapis.com",
    "datastore.googleapis.com",
    "fcmregistrations.googleapis.com",
    "firebase.googleapis.com",
    "firebaseappcheck.googleapis.com",
    "firebaseappdistribution.googleapis.com",
    "firebaseapphosting.googleapis.com",
    "firebaseapptesters.googleapis.com",
    "firebasedataconnect.googleapis.com",
    "firebaseinappmessaging.googleapis.com",
    "firebaseinstallations.googleapis.com",
    "firebaseml.googleapis.com",
    "firebaseremoteconfig.googleapis.com",
    "firebaseremoteconfigrealtime.googleapis.com",
    "firebasestorage.googleapis.com",
    "firebasevertexai.googleapis.com",
    "firestore.googleapis.com",
    "identitytoolkit.googleapis.com",
    "logging.googleapis.com",
    "mlkit.googleapis.com",
    "play.googleapis.com",
    "securetoken.googleapis.com",
    "fpnv.googleapis.com",
  ]
}
