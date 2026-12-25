/** Files the shared UI imports as text (`import sql from "./file.sql?raw"`). */
declare module "*?raw" {
  const text: string;
  export default text;
}
