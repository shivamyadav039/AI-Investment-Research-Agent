export function extractJSON(text: string): unknown {
  // Strip markdown code block wrapping if present
  let cleanText = text.trim();
  if (cleanText.startsWith("```")) {
    // Remove leading ```json or ``` and trailing ```
    cleanText = cleanText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  }

  // Find the first '{' and the last '}'
  const startIdx = cleanText.indexOf("{");
  const endIdx = cleanText.lastIndexOf("}");

  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    throw new Error("Could not locate JSON object boundaries in the model response.");
  }

  const jsonSubstring = cleanText.substring(startIdx, endIdx + 1);

  try {
    return JSON.parse(jsonSubstring);
  } catch (err) {
    // Fallback: Try to strip common trailings or unescaped newlines
    try {
      const sanitized = jsonSubstring
        .replace(/\n/g, " ")
        .replace(/\r/g, " ");
      return JSON.parse(sanitized);
    } catch {
      throw new Error(`Failed to parse extracted JSON content: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}
