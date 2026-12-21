# GymTrack PWA

App minimalista para registrar el peso (kg) y repeticiones de tus ejercicios de gimnasio y ver tu progreso en gráficos.

## Estructura
- `index.html`: Estructura principal y modales.
- `styles.css`: Estilos minimalistas con modo oscuro por defecto y botón para modo claro.
- `app.js`: Lógica de rutinas, ejercicios, series, gráficos y backup JSON (`localStorage`).
- `manifest.json`: Configuración de PWA instalable.
- `sw.js`: Service Worker para uso offline.

## Cómo usarla / instalarla
1. Subí esta carpeta a **Vercel**, **Netlify** o **GitHub Pages** (para tener HTTPS).
2. Abrila desde el navegador de tu celular:
   - **Android (Chrome):** Menú `⋮` -> **Instalar app / Agregar a la pantalla principal**.
   - **iPhone (Safari):** **Compartir** -> **Agregar a inicio**.
