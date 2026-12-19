declare module '*?worker&inline' {
  const WorkerFactory: new () => Worker;
  export default WorkerFactory;
}
declare module '*.woff2?inline' { const src: string; export default src; }
declare module '*.bin?base64' { const src: string; export default src; }
