export async function extractTextFromFile(
  buffer: Buffer,
  fileType: string
): Promise<string> {
  if (fileType === 'application/pdf' || fileType.endsWith('.pdf')) {
    return extractFromPDF(buffer);
  }

  if (
    fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    fileType === 'application/msword' ||
    fileType.endsWith('.docx') ||
    fileType.endsWith('.doc')
  ) {
    return extractFromWord(buffer);
  }

  throw new Error(`不支持的文件类型: ${fileType}`);
}

async function extractFromPDF(buffer: Buffer): Promise<string> {
  // Dynamic import to avoid pdf-parse test file loading issue on Vercel
  // @ts-expect-error pdf-parse types
  const pdfParse = (await import('pdf-parse')).default;
  const data = await pdfParse(buffer);
  return data.text.trim();
}

async function extractFromWord(buffer: Buffer): Promise<string> {
  const mammoth = (await import('mammoth')).default;
  const result = await mammoth.extractRawText({ buffer });
  return result.value.trim();
}
