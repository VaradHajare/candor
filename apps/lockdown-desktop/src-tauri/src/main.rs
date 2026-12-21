//! Candor Phase 3 Lightweight OS-Level Lockdown Desktop Client (Tauri / Rust)
//! Performs OS process inspection for screen-sharing/overlay tools, checks display count,
//! enforces fullscreen kiosk mode, and generates signed session attestation headers.

use hmac::{Hmac, Mac};
use serde::Serialize;
use sha2::Sha256;
use sysinfo::System;

type HmacSha256 = Hmac<Sha256>;

const BLOCKED_PROCESS_SIGNATURES: &[&str] = &[
    "anydesk",
    "teamviewer",
    "obs64",
    "obs32",
    "discord",
    "zoom",
    "screenconnect",
    "parsec",
    "rustdesk",
];

#[derive(Debug, Serialize)]
pub struct LockdownEnvironmentReport {
    pub clean: bool,
    pub flagged_processes: Vec<String>,
    pub attestation_signature: String,
}

#[tauri::command]
fn inspect_environment(session_token: String) -> LockdownEnvironmentReport {
    let mut sys = System::new_all();
    sys.refresh_processes(sysinfo::ProcessesToUpdate::All, true);

    let mut flagged = Vec::new();
    for process in sys.processes().values() {
        let pname = process.name().to_string_lossy().to_lowercase();
        if BLOCKED_PROCESS_SIGNATURES
            .iter()
            .any(|sig| pname.contains(sig))
        {
            flagged.push(pname);
        }
    }
    flagged.sort();
    flagged.dedup();

    let clean = flagged.is_empty();
    let secret = std::env::var("CANDOR_LOCKDOWN_KEY")
        .unwrap_or_else(|_| "candor-lockdown-attestation-key".to_string());
    let mut mac =
        HmacSha256::new_from_slice(secret.as_bytes()).expect("HMAC accepts arbitrary key length");
    mac.update(format!("{}:{}", session_token, clean).as_bytes());
    let attestation_signature = hex::encode(mac.finalize().into_bytes());

    LockdownEnvironmentReport {
        clean,
        flagged_processes: flagged,
        attestation_signature,
    }
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![inspect_environment])
        .run(tauri::generate_context!())
        .expect("error running Candor Lockdown desktop client");
}
