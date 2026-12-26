// В автономном HTML те же ресурсы читаются из встроенного пакета без сервера.
declare global {
  interface Window {quarterResource?:(key:string)=>string}
}
export const asset=(key:string)=>window.quarterResource?.(key)??key
