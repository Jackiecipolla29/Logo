import * as quickbooks from './parsers/quickbooks'
import * as generic from './parsers/generic'
import { extractText } from './extractText'
import type { ParsedStatement } from './types'

export * from './types'
export { summarize, classifyFee } from './classify'
export { extractText } from './extractText'

const PARSERS = [quickbooks]

/** Route raw statement text to the parser that recognises its format. */
export function parseStatementText(text: string): ParsedStatement {
  for (const parser of PARSERS) {
    if (parser.matches(text)) return parser.parse(text)
  }
  return generic.parse(text)
}

export async function parseStatementFile(file: File): Promise<ParsedStatement> {
  const text = await extractText(file)
  if (!text.trim()) {
    throw new Error(
      'No text could be read from this file — it may be a scan. Enter the values manually.',
    )
  }
  return parseStatementText(text)
}
