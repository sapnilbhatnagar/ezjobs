// Runs in the head of every page written outside the app, so a night reader never sees a light flash.
export const themeKey = "ezjobs.theme";
export const themeScript = `<script>try{if(localStorage.getItem("${themeKey}")==="night")document.documentElement.dataset.theme="night"}catch{}</script>`;
