export const getCompanyKey = (companyName: string): string => {
  if (companyName.includes("AI Lens")) return "ai-lens";
  if (companyName.includes("Syngenta")) return "syngenta";
  if (companyName.includes("Dr. Reddy")) return "dr.reddys";
  if (companyName.includes("Amgen")) return "amgen";
  return companyName.toLowerCase().replace(/[^a-z0-9]/g, "-");
};
