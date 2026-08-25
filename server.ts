import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import { SYSTEM_INSTRUCTION, IMAGE_GEN_PROMPT_TEMPLATE } from "./src/constants.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadEnv() {
  const candidateFiles = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), ".env.local"),
    path.resolve(__dirname, ".env"),
    path.resolve(__dirname, ".env.local"),
  ];

  for (const envPath of candidateFiles) {
    if (fs.existsSync(envPath)) {
      if (typeof (process as any).loadEnvFile === "function") {
        try {
          (process as any).loadEnvFile(envPath);
        } catch {
          // ignore
        }
      }
      try {
        const content = fs.readFileSync(envPath, "utf8");
        const lines = content.split(/\r?\n/);
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith("#")) continue;
          const eqIdx = trimmed.indexOf("=");
          if (eqIdx !== -1) {
            const key = trimmed.slice(0, eqIdx).trim();
            let val = trimmed.slice(eqIdx + 1).trim();
            if (
              (val.startsWith('"') && val.endsWith('"')) ||
              (val.startsWith("'") && val.endsWith("'"))
            ) {
              val = val.slice(1, -1);
            }
            if (!process.env[key]) {
              process.env[key] = val;
            }
          }
        }
      } catch {
        // Ignore reading error
      }
    }
  }
}

loadEnv();



const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY || "";
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
};

function formatGeminiError(err: any, model: string) {
  const status =
    err?.status ||
    err?.statusCode ||
    err?.httpStatusCode ||
    (err?.response && err?.response.status) ||
    (err?.error && err?.error.code) ||
    "N/A";
  const errorCode = err?.code || (err?.error && err?.error.status) || "N/A";
  const errorMessage = err?.message || (err?.error && err?.error.message) || String(err);
  const responseBody = err?.error || err?.response?.data || err?.details || null;

  const sanitize = (text: string) => {
    if (process.env.GEMINI_API_KEY) {
      return text.split(process.env.GEMINI_API_KEY).join("[REDACTED_API_KEY]");
    }
    return text;
  };

  return {
    model,
    httpStatus: status,
    errorCode,
    errorMessage: sanitize(errorMessage),
    responseBody: responseBody ? sanitize(JSON.stringify(responseBody, null, 2)) : undefined,
  };
}

const isTransientError = (err: any): boolean => {
  let errorMessage = "";
  let errorCode: any = null;

  if (typeof err === "object" && err !== null) {
    errorMessage = err.message || (err.error && err.error.message) || JSON.stringify(err);
    errorCode = err.code || err.status || (err.error && err.error.code);
  } else {
    errorMessage = String(err);
  }

  return (
    errorMessage.includes("500") ||
    errorMessage.includes("502") ||
    errorMessage.includes("503") ||
    errorMessage.includes("504") ||
    errorMessage.includes("429") ||
    errorMessage.includes("INTERNAL") ||
    errorMessage.includes("UNAVAILABLE") ||
    errorMessage.includes("DEADLINE_EXCEEDED") ||
    errorMessage.includes("Deadline expired") ||
    errorMessage.includes("overloaded") ||
    errorMessage.includes("high demand") ||
    errorMessage.includes("Resource has been exhausted") ||
    errorCode === 503 ||
    errorCode === 500 ||
    errorCode === 502 ||
    errorCode === 504 ||
    errorCode === 429 ||
    errorCode === 4 ||
    errorCode === "UNAVAILABLE" ||
    errorCode === "DEADLINE_EXCEEDED"
  );
};

const withRetry = async <T>(
  fn: () => Promise<T>,
  retries: number = 1,
  delay: number = 800
): Promise<T> => {
  try {
    return await fn();
  } catch (err: any) {
    if (retries > 0 && isTransientError(err)) {
      const jitter = delay * (0.8 + Math.random() * 0.4);
      console.warn(`[Server Gemini] Retrying in ${Math.round(jitter)}ms... (${retries} attempts left).`);
      await new Promise((resolve) => setTimeout(resolve, jitter));
      return withRetry(fn, retries - 1, delay * 1.5);
    }
    throw err;
  }
};

async function executeWithModelFallback<T>(
  models: string[],
  operation: (model: string) => Promise<T>
): Promise<T> {
  let lastError: any = null;
  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    try {
      return await withRetry(() => operation(model), 1, 800);
    } catch (err: any) {
      lastError = err;
      const formatted = formatGeminiError(err, model);
      console.error(`[Server Gemini Error]`);
      console.error(`  - Model: ${formatted.model}`);
      console.error(`  - HTTP Status: ${formatted.httpStatus}`);
      console.error(`  - Error Code: ${formatted.errorCode}`);
      console.error(`  - Error Message: ${formatted.errorMessage}`);
      if (formatted.responseBody) {
        console.error(`  - Response Body: ${formatted.responseBody}`);
      }
      if (i < models.length - 1) {
        console.log(`[Server Gemini] Trying next candidate model in pool...`);
        await new Promise((res) => setTimeout(res, 300));
        continue;
      }
    }
  }
  throw lastError;
}

const TEXT_CANDIDATE_MODELS = [
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-3.1-flash-lite",
  "gemini-flash-latest",
  "gemini-3.1-pro-preview",
];

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ extended: true, limit: "50mb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      hasKey: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0),
    });
  });

  // Quota verification
  app.get("/api/quota", async (_req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.json({ valid: false, message: "GEMINI_API_KEY is not set" });
      }
      const ai = getGeminiClient();
      await executeWithModelFallback(
        TEXT_CANDIDATE_MODELS,
        async (model) => {
          return await ai.models.generateContent({
            model,
            contents: "ping",
            config: { maxOutputTokens: 1 },
          });
        }
      );
      res.json({ valid: true });
    } catch (err: any) {
      console.error("[Server] Quota check failed:", err?.message || err);
      res.json({ valid: false, error: err?.message || String(err) });
    }
  });

  // Generate marketing pack (8 slides)
  app.post("/api/generate-pack", async (req, res) => {
    try {
      const { productInfo } = req.body;
      if (!productInfo || typeof productInfo !== "string" || !productInfo.trim()) {
        return res.status(400).json({ error: "Thông tin sản phẩm không được để trống." });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(400).json({
          error: "Chưa cấu hình GEMINI_API_KEY. Vui lòng thiết lập trong file .env.",
        });
      }

      const ai = getGeminiClient();

      const result = await executeWithModelFallback(TEXT_CANDIDATE_MODELS, async (model) => {
        const response = await ai.models.generateContent({
          model,
          contents: `Thông tin sản phẩm: ${productInfo}. 
Nhiệm vụ: Thiết kế 8 slide Shopee cho Desembre theo phong cách "CLINICAL ELITE" (Y khoa cao cấp).

YÊU CẦU NGÔN NGỮ:
- Tất cả các nội dung marketing (marketingLines) PHẢI bằng TIẾNG VIỆT tự nhiên, chuyên nghiệp và sang trọng. 
- Sử dụng thuật ngữ chuyên môn dược mỹ phẩm chính xác.

YÊU CẦU CẤU TRÚC NỘI DUNG (Typography Hierarchy):
- marketingLines[0]: Cấp 1 (Tiêu đề chính).
- marketingLines[1]: Cấp 2 (Tiêu đề phụ) - ĐỂ TRỐNG (Chuỗi rỗng "") cho Slide 7.
- marketingLines[2-4]: Cấp 3 (Nội dung Sticker/Các bước).

YÊU CẦU CHI TIẾT CÁC SLIDE:
- Slide 1 (Hero): Tên sản phẩm + Concept "Clinic Protocol".
- Slide 2 (Expertise): Chứng nhận ISO & Bằng sáng chế.
- Slide 3 (Micro-Problem): Phân tích sâu vấn đề da.
- Slide 4 (Formula): Giải mã thành phần theo sơ đồ phân tử. Concept "Minimalist Analysis": Tập trung vào hình ảnh sản phẩm tham chiếu ở trung tâm, bao quanh bởi 2-3 thành phần chính và sơ đồ phân tử tối giản. Tránh chi tiết thừa để slide thanh thoát, chuyên nghiệp.
- Slide 5 (Molecular Texture): Kết cấu siêu cận cảnh.
- Slide 6 (Clinical Results): Biểu đồ hiệu quả sau n ngày.
- Slide 7 (Usage): "Chu trình sử dụng chuẩn Clinic". 
    + Cấp 1: "PROTOCOL SỬ DỤNG CHUẨN SPA" hoặc tương đương.
    + Cấp 2: Luôn ĐỂ TRỐNG "".
    + Cấp 3: Mô tả các bước sử dụng. Bước 1 PHẢI mô tả đúng thao tác lấy sản phẩm tùy theo bao bì (ví dụ: bóp đầu ống nhỏ giọt nếu là ampoule, nhấn vòi xịt nếu là chai pump, dùng muỗng lấy nếu là hũ kem). 
    + Số lượng bước linh hoạt (2-4 bước) để đảm bảo tính thực tế và chuyên nghiệp nhất.
- Slide 8 (Guarantee): "An Tâm Mua Sắm Tại Desembre Official Store". Nội dung: 100% Chính hãng Hàn Quốc, Đổi trả lỗi NSX, Tư vấn miễn phí.

QUY TẮC TYPOGRAPHY: Headline dùng Manrope Bold. Ngôn ngữ chuyên nghiệp, sang trọng. Tên thương hiệu: Desembre.`,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                productName: { type: Type.STRING },
                concepts: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      type: { type: Type.STRING },
                      title: { type: Type.STRING },
                      description: { type: Type.STRING },
                      imagePrompt: { type: Type.STRING },
                      marketingLines: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      visualAdvice: { type: Type.STRING },
                    },
                    required: ["type", "title", "imagePrompt", "marketingLines", "visualAdvice", "description"],
                  },
                },
              },
              required: ["productName", "concepts"],
            },
          },
        });

        let text = response.text;
        if (!text) throw new Error("Empty response from AI model");
        // Strip markdown code block wrappers if present
        text = text.trim();
        if (text.startsWith("```json")) {
          text = text.replace(/^```json\s*/, "").replace(/\s*```$/, "");
        } else if (text.startsWith("```")) {
          text = text.replace(/^```\s*/, "").replace(/\s*```$/, "");
        }
        return JSON.parse(text);
      });

      res.json(result);
    } catch (err: any) {
      console.error("[Server] Error in generate-pack:", err);
      let clientMessage = "Lỗi khởi tạo Artboard từ AI. Vui lòng thử lại sau giây lát.";
      const errStr = String(err?.message || err);
      if (errStr.includes("503") || errStr.includes("UNAVAILABLE") || errStr.includes("high demand") || errStr.includes("overloaded")) {
        clientMessage = "Máy chủ AI hiện đang có lượng truy cập cao. Hệ thống đang sẵn sàng, vui lòng thử nhấn lại lần nữa.";
      }
      res.status(500).json({
        error: clientMessage,
      });
    }
  });

  // Generate visual studio image
  app.post("/api/generate-visual", async (req, res) => {
    try {
      const { prompt, productBase64s = [], textOverlay = "", conceptType = "Hero", variationId = 0 } = req.body;

      if (!prompt) {
        return res.status(400).json({ error: "Thiếu tham số mô tả hình ảnh (prompt)." });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(400).json({
          error: "Chưa cấu hình GEMINI_API_KEY. Vui lòng thiết lập trong mục Secrets.",
        });
      }

      const ai = getGeminiClient();
      const parts: any[] = [];

      const lines = (textOverlay || "").split("\n").map((l: string) => l.trim());
      const headline = lines[0] || "";
      const subheadline = lines[1] || "";
      const stickers = lines.slice(2).filter((l: string) => l.length > 0);

      const variationAddon =
        variationId === 0
          ? "Frontal studio lighting, soft clinical shadows."
          : "Experimental angle, floating on glass, cinematic lab light.";

      const finalPrompt = `${IMAGE_GEN_PROMPT_TEMPLATE(
        prompt,
        headline,
        subheadline,
        stickers,
        conceptType
      )} \n[TECHNICAL]: ${variationAddon}`;

      parts.push({ text: finalPrompt });

      if (Array.isArray(productBase64s) && productBase64s.length > 0) {
        const primaryImage = productBase64s[0];
        const match = primaryImage.match(/^data:(image\/[a-zA-Z0-9.+]+);base64,(.+)$/);
        if (match) {
          parts.push({
            inlineData: { mimeType: match[1], data: match[2] },
          });
          parts.push({
            text: "REFERENCE ONLY: Use this image to understand packaging design and product texture. Render the product with pristine medical-grade clarity.",
          });
        }
      }

      const imageModels = ["gemini-3.1-flash-image", "gemini-3.1-flash-lite-image"];

      const imageUrl = await executeWithModelFallback(imageModels, async (model) => {
        const response = await ai.models.generateContent({
          model,
          contents: { parts },
          config: {
            imageConfig: {
              aspectRatio: "1:1",
            },
          },
        });

        const candidate = response.candidates?.[0];
        if (!candidate) throw new Error("No image candidate returned from model.");

        const finishReason = candidate.finishReason;
        if (finishReason === "SAFETY" || finishReason === "RECITATION" || finishReason === "BLOCKLIST") {
          throw new Error(`Tạo ảnh bị chặn bởi bộ lọc an toàn: ${finishReason}`);
        }

        const partsToIterate = candidate.content?.parts || [];
        for (const part of partsToIterate) {
          if (part.inlineData) {
            return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
          }
        }

        throw new Error(`Không tìm thấy dữ liệu ảnh trong kết quả trả về.`);
      });

      res.json({ imageUrl });
    } catch (err: any) {
      console.error("[Server] Error generating visual:", err);
      let clientMessage = "Lỗi kết xuất hình ảnh từ AI.";
      const errStr = String(err?.message || err);
      if (errStr.includes("503") || errStr.includes("UNAVAILABLE") || errStr.includes("high demand") || errStr.includes("overloaded")) {
        clientMessage = "Máy chủ tạo ảnh hiện đang bận. Vui lòng thử lại sau giây lát.";
      }
      res.status(500).json({
        error: clientMessage,
      });
    }
  });

  // Vite middleware in dev, static files in prod
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Desembre Studio Director Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
