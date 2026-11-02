/**
 * Inline script for apps that cannot read the theme cookie on the server (static pages, Storybook).
 * It runs before first paint so there is no flash of the wrong theme.
 */
export const themeInitScript = `(function(){try{var d=document.documentElement;var m=document.cookie.match(/(?:^|; )cos_theme=([^;]+)/);var t=m&&m[1];if(t==='light'||t==='dark'){d.setAttribute('data-theme',t)}var l=document.cookie.match(/(?:^|; )cos_locale=([^;]+)/);if(l&&l[1]==='ur'){d.setAttribute('lang','ur');d.setAttribute('dir','rtl')}}catch(e){}})();`;
