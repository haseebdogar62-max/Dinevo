use serde::Serialize;

/// Reply of the `get_runtime_info` command.
/// Keep in sync with `desktopRuntimeInfoSchema` in packages/api-contracts.
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeInfo {
    app_version: String,
    tauri_version: String,
    os: String,
    arch: String,
}

fn runtime_info() -> RuntimeInfo {
    RuntimeInfo {
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        tauri_version: tauri::VERSION.to_string(),
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
    }
}

#[tauri::command]
fn get_runtime_info() -> RuntimeInfo {
    runtime_info()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_runtime_info])
        .run(tauri::generate_context!())
        .expect("error while running Dinevo Admin");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn runtime_info_serializes_with_camel_case_keys() {
        let json = serde_json::to_value(runtime_info()).unwrap();
        for key in ["appVersion", "tauriVersion", "os", "arch"] {
            assert!(
                json.get(key).and_then(|v| v.as_str()).is_some_and(|s| !s.is_empty()),
                "missing or empty key: {key}"
            );
        }
        assert_eq!(json["appVersion"], env!("CARGO_PKG_VERSION"));
    }
}
