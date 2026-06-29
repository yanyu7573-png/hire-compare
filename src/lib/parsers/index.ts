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

  // Fallback: send PDF to DashScope vision model (for image-based PDFs)
  return extractFromPDFViaDashScope(buffer);
}

async function extractFromPDFViaDashScope(buffer: Buffer): Promise<string> {
  const OpenAI = (await import('openai')).default;
  const ai = new OpenAI({
    apiKey: process.env.DASHSCOPE_API_KEY!,
    baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  });

  const base64 = buffer.toString('base64');

  const response = await ai.chat.completions.create({
    model: 'qwen-vl-max',
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image_url',
            image_url: { url: `data:application/pdf;base64,${base64}` },
          } as any,
          {
            type: 'text',
            text: '请将这份简历的所有文字内容完整提取出来，保持原有结构，不要添加任何解释或额外内容。',
          },
        ],
      },
    ],
  });

  return response.choices[0]?.message?.content?.trim() || '';
}

async function extractFromWord(buffer: Buffer): Promise<string> {
  const mammoth = (await import('mammoth')).default;
  const result = await mammoth.extractRawText({ buffer });
  return result.value.trim();
}
