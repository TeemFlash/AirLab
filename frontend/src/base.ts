// Prefix for files in public/. The site is served from "/" locally and from "/<repo>/" on GitHub Pages.
export const asset = (path:string) => import.meta.env.BASE_URL + path.replace(/^\//,'');
