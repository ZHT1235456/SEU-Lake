fn main() {
    // Recompile Windows resources when an icon is replaced in place.
    println!("cargo:rerun-if-changed=icons/seu-lake.ico");
    tauri_build::build()
}
