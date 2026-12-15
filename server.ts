import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function computeSvgDimensions(width?: number, height?: number): { svgW: number; svgH: number } {
  const w = typeof width === 'number' && width > 0 ? width : 16;
  const h = typeof height === 'number' && height > 0 ? height : 9;
  const ratio = Math.max(0.2, Math.min(8, w / h));
  if (ratio >= 1) {
    return { svgW: 1600, svgH: Math.max(240, Math.round(1600 / ratio)) };
  }
  return { svgW: Math.max(360, Math.round(1600 * ratio)), svgH: 1600 };
}

function sanitizeSvg(rawSvg: string, svgW: number, svgH: number): string | null {
  const match = rawSvg.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return null;

  let svg = match[0]
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/xlink:href\s*=\s*["']https?:[^"']*["']/gi, '')
    .replace(/href\s*=\s*["']https?:[^"']*["']/gi, '');

  if (!/\bxmlns=/.test(svg)) {
    svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/\bwidth=/.test(svg)) {
    svg = svg.replace('<svg', `<svg width="${svgW}" height="${svgH}"`);
  }
  if (!/\bviewBox=/.test(svg)) {
    svg = svg.replace('<svg', `<svg viewBox="0 0 ${svgW} ${svgH}"`);
  }
  return svg;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.post('/api/ai/generate-design', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error:
          'Chưa cấu hình GEMINI_API_KEY. Vui lòng kiểm tra khóa API trong mục Settings > Secrets.',
      });
      return;
    }

    const { prompt, productLabel, eventName, subtitle, width, height } = req.body as {
      prompt?: string;
      productLabel?: string;
      eventName?: string;
      subtitle?: string;
      width?: number;
      height?: number;
    };

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'Thiếu mô tả ý tưởng thiết kế.' });
      return;
    }

    const { svgW, svgH } = computeSvgDimensions(width, height);
    const fullPrompt = [
      `Create a rich, print-ready, flat 2D vector SVG graphic design for "${productLabel || 'Event Banner'}".`,
      `Canvas size: width=${svgW}, height=${svgH}, viewBox="0 0 ${svgW} ${svgH}".`,
      eventName ? `Main event title to feature: "${eventName}".` : '',
      subtitle ? `Subtitle / tagline: "${subtitle}".` : '',
      `User style direction: "${prompt.trim()}".`,
      'Requirements:',
      '- Output ONLY self-contained valid SVG using <defs>, <linearGradient>, <radialGradient>, <rect>, <circle>, <polygon>, <path>, <line>, and <text>.',
      '- Use clean sans-serif font-family="Arial, Helvetica, sans-serif" so Vietnamese diacritics render cleanly everywhere.',
      '- Include layered geometric decorative shapes, crisp contrast, subtle accent bars, and balanced visual hierarchy.',
      '- Keep colors balanced for CMYK matte printing (avoid glaring pure neon overexposure).',
      '- Do NOT include <script>, <foreignObject>, or external image URLs.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: fullPrompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              svgMarkup: {
                type: Type.STRING,
                description: 'Complete valid <svg>...</svg> markup with explicit width, height, and viewBox.',
              },
            },
            required: ['svgMarkup'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as { svgMarkup?: string };
      const cleanedSvg = parsed.svgMarkup ? sanitizeSvg(parsed.svgMarkup, svgW, svgH) : null;

      if (!cleanedSvg) {
        res.status(502).json({
          error: 'AI chưa tạo được bố cục SVG hợp lệ. Vui lòng thử mô tả lại rõ hơn.',
        });
        return;
      }

      const base64 = Buffer.from(cleanedSvg, 'utf-8').toString('base64');
      const imageDataUrl = `data:image/svg+xml;base64,${base64}`;
      res.json({ imageDataUrl, mimeType: 'image/svg+xml' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID') || msg.includes('403')) {
        res.status(403).json({
          error: 'Khóa API không hợp lệ. Vui lòng kiểm tra GEMINI_API_KEY trong Settings > Secrets.',
        });
        return;
      }
      res.status(500).json({ error: `Lỗi tạo thiết kế AI: ${msg}` });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
