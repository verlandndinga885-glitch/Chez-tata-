//! Chez Tata — appli Windows (Tauri v2).
//! Le site (dossier `dist`) est embarqué dans l'appli : le client peut consulter le menu et commander
//! exactement comme sur téléphone. Menu de la fenêtre : Accueil / Menu / Suivi.

use tauri::menu::{MenuBuilder, MenuItemBuilder, SubmenuBuilder};
use tauri::{AppHandle, Manager};

/// Change de page dans l'appli (le site utilise des adresses du type « #/menu »).
fn aller(app: &AppHandle, route: &str) {
    if let Some(fenetre) = app.get_webview_window("main") {
        let _ = fenetre.eval(&format!("window.location.hash = '{}';", route));
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let accueil = MenuItemBuilder::with_id("nav_accueil", "Accueil")
                .accelerator("CmdOrCtrl+1")
                .build(app)?;
            let menu = MenuItemBuilder::with_id("nav_menu", "Menu")
                .accelerator("CmdOrCtrl+2")
                .build(app)?;
            let suivi = MenuItemBuilder::with_id("nav_suivi", "Suivi")
                .accelerator("CmdOrCtrl+3")
                .build(app)?;
            let quitter = MenuItemBuilder::with_id("quitter", "Quitter")
                .accelerator("CmdOrCtrl+Q")
                .build(app)?;

            let navigation = SubmenuBuilder::new(app, "Chez Tata")
                .item(&accueil)
                .item(&menu)
                .item(&suivi)
                .separator()
                .item(&quitter)
                .build()?;

            app.set_menu(MenuBuilder::new(app).item(&navigation).build()?)?;
            Ok(())
        })
        .on_menu_event(|app, event| match event.id().as_ref() {
            "nav_accueil" => aller(app, "#/"),
            "nav_menu" => aller(app, "#/menu"),
            "nav_suivi" => aller(app, "#/suivi"),
            "quitter" => app.exit(0),
            _ => {}
        })
        .run(tauri::generate_context!())
        .expect("erreur au lancement de Chez Tata");
}
