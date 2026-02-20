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
  // Try pdf-parse first
  try {
    // @ts-expect-error pdf-parse types
    const pdfParse = (await import('pdf-parse/lib/pdf-parse.js')).default || (await import('pdf-parse')).default;
    const data = await pdfParse(buffer);
    const text = data.text?.trim() || '';
    if (text.length >= 10) return text;
  } catch {
    // fall through to Claude fallback
  }

  // Fallback: send PDF directly to Claude (handles image-based or complex PDFs)
  return extractFromPDFViaClaude(buffer);
}

async function extractFromPDFViaClaude(buffer: Buffer): Promise<string> {
  const Anthropic = (await import('@anthropic-ai/sdk')).default;
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });

  const base64 = buffer.toString('base64');

  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 4096,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'document',
            source: {
              type: 'base64',
              media_type: 'application/pdf',
              data: base64,
            },
          } as any,
          {
            type: 'text',
            text: '请将这份简历的所有文字内容完整提取出来，保持原有结构，不要添加任何解释或额外内容。',
          },
        ],
      },
    ],
  });

  const text = message.content[0].type === 'text' ? message.content[0].text : '';
  return text.trim();
}

async function extractFromWord(buffer: Buffer): Promise<string> {
  const mammoth = (await import('mammoth')).default;
  const result = await mammoth.extractRawText({ buffer });
  return result.value.trim();
}
