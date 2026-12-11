declare module 'bcryptjs' {
  const bcrypt: {
    hash(data: string, saltRounds: number): Promise<string>;
    compare(data: string, encrypted: string): Promise<boolean>;
  };
  export default bcrypt;
}
declare module 'pdf-parse' {
  type PDFData = { text: string; numpages: number; info: Record<string, unknown>; metadata: unknown; version: string };
  function pdfParse(data: Buffer): Promise<PDFData>;
  export default pdfParse;
}
