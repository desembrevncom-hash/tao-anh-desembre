import { MarketingResult } from "../types";

export const checkHealth = async (): Promise<{ status: string; hasKey: boolean }> => {
  try {
    const res = await fetch("/api/health");
    if (!res.ok) return { status: "error", hasKey: false };
    return await res.json();
  } catch {
    return { status: "error", hasKey: false };
  }
};

export const checkQuota = async (): Promise<boolean> => {
  try {
    const res = await fetch("/api/quota");
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data.valid);
  } catch (error) {
    console.error("[GeminiService] Quota check error:", error);
    return false;
  }
};

export const generateShopeePack = async (
  productInfo: string,
  productImageCount: number
): Promise<MarketingResult> => {
  const response = await fetch("/api/generate-pack", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productInfo, productImageCount }),
  });

  if (!response.ok) {
    let errorMsg = "Lỗi khi tạo dữ liệu chiến dịch từ máy chủ.";
    try {
      const errData = await response.json();
      if (errData.error) errorMsg = errData.error;
    } catch {
      // fallback
    }
    throw new Error(errorMsg);
  }

  const data = await response.json();
  return data as MarketingResult;
};

export const generateConceptImage = async (
  prompt: string,
  productBase64s: string[] = [],
  textOverlay: string = "",
  conceptType: string = "Hero",
  variationId: number = 0
): Promise<string> => {
  const response = await fetch("/api/generate-visual", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt,
      productBase64s,
      textOverlay,
      conceptType,
      variationId,
    }),
  });

  if (!response.ok) {
    let errorMsg = "Lỗi kết xuất hình ảnh từ AI.";
    try {
      const errData = await response.json();
      if (errData.error) errorMsg = errData.error;
    } catch {
      // fallback
    }
    throw new Error(errorMsg);
  }

  const data = await response.json();
  if (!data.imageUrl) {
    throw new Error("Không nhận được dữ liệu hình ảnh trả về.");
  }
  return data.imageUrl;
};
