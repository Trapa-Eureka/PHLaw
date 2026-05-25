declare module 'word-extractor' {
  interface Document {
    getBody(): string
    getHeaders(): string
    getFooters(): string
    getAnnotations(): string
    getFootnotes(): string
    getEndnotes(): string
    getTextboxes(): string
  }
  class WordExtractor {
    extract(source: string | Buffer): Promise<Document>
  }
  export default WordExtractor
}
