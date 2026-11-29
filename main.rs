// Pas de fenêtre console noire sous Windows dans la version finale
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    chez_tata_lib::run()
}
