/// <reference types="vite/client" />
// В автономном HTML те же ресурсы читаются из встроенного пакета без сервера.
declare global {
  interface Window {quarterResource?:(key:string)=>string}
}
export const asset=(key:string)=>import.meta.env.MODE==='pages'
  ? key.replace(/\.png$/,'.webp')
  : window.quarterResource?.(key)??key
