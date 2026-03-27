import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Mock AI image analysis endpoint.
 *
 * In production this would call OpenAI's vision API:
 *   const response = await openai.chat.completions.create({
 *     model: "gpt-4o",
 *     messages: [{ role: "user", content: [
 *       { type: "text", text: "Analyze this product image for return/warranty claim..." },
 *       { type: "image_url", image_url: { url: imageDataUrl } },
 *     ]}],
 *   });
 *
 * For demo, returns realistic mock responses based on the product name/SKU.
 */

interface AnalysisResult {
  description: string;
  suggestedReason: string;
  confidence: number;
  warrantyEligible: boolean;
  details: string;
}

const MOCK_ANALYSES: Record<string, AnalysisResult> = {
  "water-heater": {
    description:
      "Visible corrosion and mineral deposits around the bottom drain valve. Signs of slow leak with water staining on the base plate.",
    suggestedReason: "defective",
    confidence: 0.92,
    warrantyEligible: true,
    details:
      "The corrosion pattern is consistent with an internal tank failure, not external damage. Rust formation at the base indicates a breach in the glass lining. This is a manufacturing defect covered under standard warranty.",
  },
  "tankless-heater": {
    description:
      "Unit displaying error code E11 on digital panel. No visible external damage. Gas line connections appear intact.",
    suggestedReason: "warranty_claim",
    confidence: 0.88,
    warrantyEligible: true,
    details:
      "Error code E11 indicates an ignition failure, typically caused by a faulty gas valve or flame sensor. This is an internal component failure consistent with a warranty claim. Unit age appears within warranty period based on label date.",
  },
  compressor: {
    description:
      "Scroll compressor shows signs of seizure. Oil discoloration visible at service port. No physical dents or shipping damage detected.",
    suggestedReason: "warranty_claim",
    confidence: 0.95,
    warrantyEligible: true,
    details:
      "The dark oil color suggests internal bearing wear or refrigerant contamination. Compressor seizure within the first year strongly indicates a manufacturing defect. No evidence of improper installation or physical abuse.",
  },
  "ac-unit": {
    description:
      "Dented condenser fins on two sides of the unit. Packaging appears to have been compromised during transit. Styrofoam inserts displaced.",
    suggestedReason: "damaged_shipping",
    confidence: 0.94,
    warrantyEligible: false,
    details:
      "Damage pattern is consistent with impact during shipping rather than a manufacturing defect. The condenser coil fins are bent inward in a localized area, typical of drop or crush damage. This should be filed as a freight claim, not a warranty claim.",
  },
  valve: {
    description:
      "Pressure relief valve shows continuous weeping at the discharge port. No visible physical damage or improper installation signs.",
    suggestedReason: "defective",
    confidence: 0.86,
    warrantyEligible: true,
    details:
      "Continuous weeping without overpressure conditions indicates a defective valve seat or spring. The valve body shows no signs of corrosion or scale buildup that would indicate misuse. Replacement recommended under warranty.",
  },
  thermostat: {
    description:
      "LCD display is completely blank. Housing is intact with no burn marks or water damage. Battery compartment is clean.",
    suggestedReason: "defective",
    confidence: 0.82,
    warrantyEligible: true,
    details:
      "Blank display with intact housing suggests an internal electronics failure — likely a failed voltage regulator or display driver IC. No evidence of power surge damage (no burn marks). Consistent with a component-level manufacturing defect.",
  },
  regulator: {
    description:
      "Backflow preventer is in original sealed packaging. Items appear unused and in new condition.",
    suggestedReason: "overstock",
    confidence: 0.97,
    warrantyEligible: false,
    details:
      "Product is in original unopened packaging with no signs of use or installation. This appears to be an overstock/unused return rather than a defect or damage claim. Eligible for restock, not warranty.",
  },
};

function getAnalysis(productName: string, productSku: string): AnalysisResult {
  const searchText = `${productName} ${productSku}`.toLowerCase();

  if (searchText.includes("tankless")) return MOCK_ANALYSES["tankless-heater"]!;
  if (searchText.includes("water heater") || searchText.includes("wh-"))
    return MOCK_ANALYSES["water-heater"]!;
  if (searchText.includes("compressor") || searchText.includes("cp-"))
    return MOCK_ANALYSES["compressor"]!;
  if (searchText.includes("ac") || searchText.includes("split"))
    return MOCK_ANALYSES["ac-unit"]!;
  if (searchText.includes("thermostat") || searchText.includes("th-"))
    return MOCK_ANALYSES["thermostat"]!;
  if (searchText.includes("relief") || searchText.includes("prv"))
    return MOCK_ANALYSES["valve"]!;
  if (searchText.includes("backflow") || searchText.includes("bfp"))
    return MOCK_ANALYSES["regulator"]!;
  if (searchText.includes("valve") || searchText.includes("reducing"))
    return MOCK_ANALYSES["valve"]!;

  // Default fallback
  return {
    description:
      "Product shows visible signs of malfunction. Unable to determine specific cause from image alone.",
    suggestedReason: "defective",
    confidence: 0.65,
    warrantyEligible: false,
    details:
      "Image quality or product type requires manual inspection. Recommend physical inspection by warehouse team before warranty determination.",
  };
}

export async function POST(request: Request) {
  const body = await request.json();
  const { productName, productSku } = body as {
    productName?: string;
    productSku?: string;
  };

  if (!productName) {
    return NextResponse.json(
      { error: "productName is required" },
      { status: 400 },
    );
  }

  // Simulate API latency
  await new Promise((r) => setTimeout(r, 1200 + Math.random() * 800));

  const analysis = getAnalysis(productName, productSku ?? "");

  return NextResponse.json(analysis);
}
